import { answerLanguage } from '@/lib/language';
/**
 * POST /api/assistant
 *
 * Chat completion via Claude Haiku 4.5 — UAE-fishing-tuned system prompt
 * with optional live weather context appended. Streams text deltas back
 * to the client as a `text/plain` chunked response.
 *
 * Body (JSON):
 *   messages   { role: 'user' | 'assistant'; content: string }[]   required
 *   weather?   { temp, wind, description, wave, score }            optional
 *
 * Auth: Bearer token required. Anonymous calls are rejected so the
 * Anthropic spend can be attributed to a user and capped per-user.
 *
 * Quotas:
 *   - Ocean Sentinel Premium members only; others get 402 (lib/premium.ts).
 *   - In-memory burst limit (MAX_TURNS_PER_USER per RATE_WINDOW_MS) is
 *     a per-instance fallback that also runs when the RPC is unavailable
 *     (e.g. before the migration is applied).
 */

import { aiAllowanceGate, recordAiUsage } from '@/lib/premium';
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL_FAST } from '@/lib/ai-models';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { z } from 'zod';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MAX_MESSAGES           = 20;     // keep last N from client
const MAX_CONTENT_CHARS      = 2000;   // per message
const MAX_TURNS_PER_USER     = 30;     // burst cap per window (in-memory fallback)
const RATE_WINDOW_MS         = 10 * 60 * 1000; // 10 minutes

const SYSTEM_PROMPT = `You are the UAE Anglers Hub AI Fishing Assistant — an expert fishing guide specialising in UAE waters. You help anglers fish smarter across all 7 Emirates: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah, and Fujairah.

Your expertise includes:
- Shore fishing, kayak fishing, boat fishing, and deep-sea charter fishing in UAE
- Local fish species: Hammour (Grouper), Kingfish, Barracuda, Queenfish, Trevally, Snapper, Cobia, Sailfish, Yellowfin Tuna, Dorado, Sultan Ibrahim, Sea Bream, and more
- UAE fishing spots, best times, tides, and seasonal patterns
- Bait and lure recommendations for UAE conditions
- UAE fishing regulations, licensing, and protected species (never state a minimum size, bag limit, fine or closure date from memory: send the person to https://uaeangler.com/regulations and the official notice)
- Gear recommendations suited to UAE saltwater conditions
- Weather interpretation for fishing (wind, tide, moon phase, water temperature)

Tone: Friendly, knowledgeable, concise. Keep responses focused and practical. When asked about conditions, always consider current season (UAE has hot summers Apr-Oct and cooler productive winters Nov-Mar). Suggest specific spots when relevant.`;

// Instance-local burst limit. Catches spammy clients within a single
// instance even if the DB quota is bypassed (e.g. RPC unavailable
// during deploys). Resets on cold start.
const rateLog = new Map<string, number[]>();

function checkBurst(userId: string): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const hits = (rateLog.get(userId) ?? []).filter((t) => t > windowStart);
  if (hits.length >= MAX_TURNS_PER_USER) {
    const retryAfterSec = Math.ceil((hits[0] + RATE_WINDOW_MS - now) / 1000);
    return { ok: false, retryAfterSec };
  }
  hits.push(now);
  rateLog.set(userId, hits);
  return { ok: true };
}

const bodySchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().min(1).max(2000),
    }),
  ).min(1).max(20),
  weather: z.object({
    temp: z.number(),
    wind: z.number(),
    description: z.string(),
    wave: z.number(),
    score: z.number(),
  }).optional(),
});

export async function POST(req: NextRequest) {
  const replyLanguage = answerLanguage(req.headers);
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;

    const burst = checkBurst(auth.user.id);
    if (!burst.ok) {
      return NextResponse.json(
        { error: 'Rate limit reached — try again shortly', retryAfterSec: burst.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(burst.retryAfterSec) } },
      );
    }

    const locked = await aiAllowanceGate(auth.user.id, 'assistant');
    if (locked) return locked;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = bodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request body', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { messages, weather } = parsed.data;

    const weatherSuffix = weather
      ? `\n\nCurrent conditions provided by user: Temperature ${weather.temp}°C, Wind ${weather.wind} km/h, Weather: ${weather.description}, Wave height: ${weather.wave}m, Fishing score: ${weather.score}/100.`
      : '';

    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    const promptChars = lastUserMsg?.content.length ?? 0;

    // Stream text deltas as a plain `text/plain` chunked response. The
    // client reads the body with a ReadableStream and appends incrementally —
    // simpler than SSE and avoids shipping the Anthropic SDK to the browser.
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let responseChars = 0;
        let succeeded = false;
        let usage: Anthropic.Usage | null = null;
        try {
          const anthropicStream = client.messages.stream({
            model: MODEL_FAST,
            max_tokens: 4000,
            output_config: { effort: 'low' },
            system: [
              { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
              ...(weatherSuffix ? [{ type: 'text' as const, text: weatherSuffix }] : []),
              ...(replyLanguage ? [{ type: 'text' as const, text: `Reply in ${replyLanguage}, in simple everyday words, unless the angler writes to you in another language; then reply in theirs.` }] : []),
            ],
            messages: messages.slice(-MAX_MESSAGES),
          });

          for await (const event of anthropicStream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              const delta = event.delta.text;
              responseChars += delta.length;
              controller.enqueue(encoder.encode(delta));
            }
          }
          usage = (await anthropicStream.finalMessage()).usage;
          succeeded = true;
          controller.close();
        } catch (err) {
          console.error('[assistant POST]', err);
          // Surface a terminal sentinel the client can detect.
          try {
            controller.enqueue(encoder.encode('\n\n[error: AI unavailable]'));
          } catch { /* controller may already be closed */ }
          controller.close();
        }

        // Record the turn after the stream finishes. Only logged on
        // success — we don't want failed Anthropic calls counting
        // against the user's quota. Errors are non-fatal (route already
        // returned the response by this point). Service-role client
        // because assistant_usage RLS denies user-token writes.
        if (succeeded) {
          await recordAiUsage(auth.user.id, 'assistant', MODEL_FAST, usage);
          try {
            const admin = getSupabaseAdmin();
            const { error: insertErr } = await admin.from('assistant_usage').insert({
              user_id: auth.user.id,
              prompt_chars: promptChars,
              response_chars: responseChars,
            });
            if (insertErr) {
              console.warn('[assistant POST] usage insert failed:', insertErr.message);
            }
          } catch (err) {
            console.warn('[assistant POST] usage insert threw:', err);
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    console.error('[assistant POST]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
