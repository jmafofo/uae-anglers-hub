/**
 * POST /api/admin/field-data — review anglers' field data (admins only).
 *   { kind: 'photo', id, decision: 'approve' | 'reject', note? }
 *   { kind: 'species', id, decision: 'confirm' | 'reject', status?: 'native' | 'introduced' | 'invasive', note? }
 * Confirming a species report adds the species to discovered_species (or links
 * to the existing entry) and marks every pending report of it confirmed.
 */
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL_FAST, replyText } from '@/lib/ai-models';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { fishSpecies } from '@/lib/species';
import { findKnownSpecies, speciesSlug } from '@/lib/field-data';
import { translateDiscovered } from '@/lib/field-data-translate';

async function requireAdmin(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;
  const { data } = await getSupabaseAdmin().from('profiles').select('is_admin').eq('id', auth.user.id).maybeSingle();
  return data?.is_admin ? auth : { ok: false as const, response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
}

const input = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('photo'), id: z.uuid(), decision: z.enum(['approve', 'reject']), note: z.string().trim().max(500).optional() }),
  z.object({ kind: z.literal('species'), id: z.uuid(), decision: z.enum(['confirm', 'reject']), status: z.enum(['native', 'introduced', 'invasive']).optional(), note: z.string().trim().max(500).optional() }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req); if (!auth.ok) return auth.response;
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the details.' }, { status: 400 });
  const b = parsed.data, db = getSupabaseAdmin(), now = new Date().toISOString(), review = { reviewed_by: auth.user.id, reviewed_at: now, review_note: b.note || null };

  if (b.kind === 'photo') {
    const { data, error } = await db.from('spot_photos').update({ status: b.decision === 'approve' ? 'approved' : 'rejected', ...review }).eq('id', b.id).eq('status', 'pending').select('id,storage_path').maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 503 });
    if (!data) return NextResponse.json({ error: 'Already reviewed or not found.' }, { status: 404 });
    if (b.decision === 'reject' && data.storage_path) await db.storage.from('spot-photos').remove([data.storage_path]);
    return NextResponse.json({ ok: true });
  }

  const { data: report } = await db.from('species_reports').select('*').eq('id', b.id).maybeSingle();
  if (!report) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (report.status !== 'pending') return NextResponse.json({ error: 'Already reviewed.' }, { status: 409 });
  if (b.decision === 'reject') {
    await db.from('species_reports').update({ status: 'rejected', ...review }).eq('id', b.id);
    return NextResponse.json({ ok: true });
  }
  const status = b.status ?? (report.kind === 'possible_invasive' ? 'introduced' : 'native');

  // A species already in the guide only needs the report confirmed (a non-native sighting).
  const listed = findKnownSpecies(fishSpecies, report.species, report.scientific_name);
  let slug = listed?.slug ?? null;
  if (!listed) {
    const { data: existing } = await db.from('discovered_species').select('slug').ilike('scientific_name', report.scientific_name).maybeSingle();
    slug = existing?.slug ?? null;
    if (!existing) {
      const base = speciesSlug(report.species);
      const { data: taken } = await db.from('discovered_species').select('slug').like('slug', `${base}%`);
      slug = taken?.some(t => t.slug === base) ? `${base}-${(taken.length + 1)}` : base;
      const description = await draftDescription(report, status).catch(() => null);
      // The other 10 languages; {} on failure, and the admin page can translate again.
      const translations = await translateDiscovered({ name: report.species, scientific_name: report.scientific_name, family: report.family, description });
      const row = {
        slug, name: report.species, scientific_name: report.scientific_name, family: report.family, status,
        description, photo_url: report.photo_url, first_report_id: report.id, first_seen_at: report.created_at,
        emirate: null,
      };
      let { error } = await db.from('discovered_species').insert({ ...row, translations });
      // Before the translations column exists, save the species without them.
      if (error && /translations/i.test(error.message)) ({ error } = await db.from('discovered_species').insert(row));
      if (error) return NextResponse.json({ error: 'Could not add the species.' }, { status: 503 });
    } else if (status !== 'native') {
      await db.from('discovered_species').update({ status }).eq('slug', existing.slug);
    }
  }
  await db.from('species_reports').update({ status: 'confirmed', ...review }).eq('status', 'pending').ilike('scientific_name', report.scientific_name);
  return NextResponse.json({ ok: true, slug, listed: Boolean(listed) });
}

/** Two or three plain sentences for the species guide, from what the report says. An admin can edit it later. */
async function draftDescription(r: Record<string, unknown>, status: string): Promise<string | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const res = await client.messages.create({
    model: MODEL_FAST, max_tokens: 2000, output_config: { effort: 'low' },
    messages: [{ role: 'user', content: `Write 2–3 plain, factual sentences for a UAE anglers' species guide about ${r.species} (${r.scientific_name}${r.family ? `, ${r.family}` : ''}). It was recently identified from an angler's catch in the UAE and confirmed by our team as ${status === 'native' ? 'native to UAE waters but new to our guide' : status === 'introduced' ? 'introduced to the UAE by people' : 'an invasive species in the UAE'}. Say what it looks like and where it lives. No advice on keeping, releasing or killing fish. Notes from the identification: ${JSON.stringify(r.ai_assessment ?? {}).slice(0, 1200)}. Reply with the sentences only.` }],
  });
  const text = replyText(res).trim();
  return text ? text.slice(0, 2000) : null;
}
