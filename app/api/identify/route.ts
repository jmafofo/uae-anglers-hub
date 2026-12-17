/**
 * POST /api/identify
 *
 * Upgraded fish identification:
 * - Claude Sonnet vision model (much better accuracy than Haiku)
 * - GPS-aware: filters species list to the correct UAE coast
 * - Returns top-3 candidates with confidence percentages
 * - Morphological feature descriptions for each candidate
 *
 * Body (JSON):
 *   imageUrl?    string   — publicly accessible URL
 *   imageBase64? string   — base64-encoded image (no data: prefix)
 *   mimeType?    string   — default "image/jpeg"
 *   latitude?    number   — capture location
 *   longitude?   number   — capture location
 *
 * Response (identified):
 *   { status, species, confidence, confidence_pct, candidates[], location_context, image_quality }
 *
 * Response (unnamed):
 *   { status, unnamed_key, confidence, reasoning, location_context }
 *
 * Auth: Bearer token required. Guests are rejected — vision calls are
 * expensive and need a user_id. Only Ocean Sentinel Premium members
 * can identify (see lib/premium.ts).
 */

import { aiAllowanceGate, recordAiUsage } from '@/lib/premium';
import { NextRequest, NextResponse } from 'next/server';
import type { ImageBlockParam } from '@anthropic-ai/sdk/resources/messages';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL_VISION, replyText } from '@/lib/ai-models';
import exifr from 'exifr';
import { getUserSupabase } from '@/lib/api-auth';
import { createClient } from '@supabase/supabase-js';
import { fishSpecies, speciesMorphologyMap, type FishSpecies } from '@/lib/species';
import { answerLanguage, languageInstruction } from '@/lib/language';
import speciesPhotos from '@/lib/species-images';
import { discoveryKind, findKnownSpecies, provisionalSpecies, UAE_STATUSES, REPORT_MIN_CONFIDENCE, type UaeStatus, type DiscoveredSpecies } from '@/lib/field-data';
import { loadDiscoveredSpecies, recordSpeciesReport, storeReportPhoto } from '@/lib/field-data-db';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Free-tier daily cap. Ocean Sentinel premium users bypass this.
// Guests (unauthenticated) get the same cap tracked by a separate
// mechanism upstream (e.g. IP rate limit at the CDN) — this route
// simply refuses to write audit rows for guests.

function adminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

// ── Geography helpers ─────────────────────────────────────────────────────────

/** Rough UAE coast detection based on longitude.
 *  Persian Gulf: west/north coast, lon < 56.4
 *  Gulf of Oman: east coast, lon >= 56.4
 *  Returns null if coordinates are outside the UAE bounding box.
 */
function detectCoast(lat: number, lng: number): 'Persian Gulf' | 'Gulf of Oman' | null {
  if (lat < 22 || lat > 27 || lng < 50 || lng > 60) return null;
  return lng < 56.4 ? 'Persian Gulf' : 'Gulf of Oman';
}

/** Filter species to those known in the capture location's coastal zone. */
function getSpeciesForLocation(lat?: number, lng?: number): FishSpecies[] {
  if (lat == null || lng == null) return fishSpecies;
  const coast = detectCoast(lat, lng);
  if (!coast) return fishSpecies; // outside UAE — use full list
  return fishSpecies.filter(s => s.coast === coast || s.coast === 'Both');
}

/** Human-readable location context for the prompt. */
function buildLocationContext(lat?: number, lng?: number): string {
  if (lat == null || lng == null) return '';
  const coast = detectCoast(lat, lng);
  const region = coast ?? 'UAE waters';
  return `Capture location: ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E — ${region}`;
}

/** Extract GPS + capture time from a base64-encoded photo (EXIF).
 *  Returns nulls when absent — many chat apps strip EXIF. */
async function extractExif(imageBase64: string): Promise<{ latitude: number | null; longitude: number | null; takenAt: string | null }> {
  try {
    const buffer = Buffer.from(imageBase64, 'base64');
    const data = await exifr.parse(buffer, { gps: true, pick: ['DateTimeOriginal', 'CreateDate'] });
    if (!data) return { latitude: null, longitude: null, takenAt: null };
    const taken = (data.DateTimeOriginal ?? data.CreateDate) as Date | undefined;
    return {
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
      takenAt: taken instanceof Date && !isNaN(taken.getTime()) ? taken.toISOString() : null,
    };
  } catch {
    return { latitude: null, longitude: null, takenAt: null };
  }
}

/** Cap on reference exemplar images attached to the vision call. */
const MAX_EXEMPLARS = 6;

/** Alternatives below this are lookalikes padding the list, not real possibilities. */
const MIN_ALTERNATIVE_PCT = 0.2;

/**
 * Pick reference exemplars — species that (a) pass the coast filter, (b) have
 * a reviewed local photo. Most-caught species first (self-improving: the DB
 * learns which species anglers actually need identified), catalogue order as
 * fallback. Fail-open: any error just means no exemplars.
 */
async function pickExemplars(relevant: FishSpecies[]): Promise<FishSpecies[]> {
  const withPhotos = relevant.filter((s) => (speciesPhotos[s.slug] ?? []).length > 0);
  try {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } },
    );
    const { data } = await admin.from('catches').select('species').limit(1000);
    const counts = new Map<string, number>();
    for (const row of data ?? []) {
      const key = String(row.species ?? '').trim().toLowerCase();
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const score = (s: FishSpecies) =>
      counts.get(s.name.toLowerCase()) ?? counts.get(s.localName.toLowerCase()) ?? 0;
    return [...withPhotos].sort((a, b) => score(b) - score(a)).slice(0, MAX_EXEMPLARS);
  } catch {
    return withPhotos.slice(0, MAX_EXEMPLARS);
  }
}

// ── Unnamed key generator ─────────────────────────────────────────────────────

async function generateUnnamedKey(token: string): Promise<string> {
  const sb = getUserSupabase(token);
  const { count } = await sb
    .from('catches')
    .select('*', { count: 'exact', head: true })
    .eq('identification_status', 'unnamed');
  const n = ((count ?? 0) + 1).toString().padStart(4, '0');
  return `unnamed_${n}`;
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // ── Required auth ─────────────────────────────────────────────────────────
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { error: 'Sign in to identify fish.' },
      { status: 401 },
    );
  }
  const userToken = authHeader.slice(7);
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${userToken}` } } },
  );
  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
  }
  const userId = user.id;

  const locked = await aiAllowanceGate(userId, 'identify');
  if (locked) return locked;

  // ── Parse body ────────────────────────────────────────────────────────────
  let body: {
    imageUrl?: string;
    imageBase64?: string;
    mimeType?: string;
    latitude?: number;
    longitude?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { imageUrl, imageBase64, mimeType = 'image/jpeg', latitude, longitude } = body;

  if (!imageUrl && !imageBase64) {
    return NextResponse.json(
      { error: 'Provide either imageUrl or imageBase64' },
      { status: 400 },
    );
  }

  // ── EXIF geopositioning (Ocean Sentinel photo metadata) ──────────────────
  // Client-supplied coords win; otherwise fall back to the photo's own GPS.
  const exif = imageBase64 ? await extractExif(imageBase64) : null;
  const effLat = latitude ?? exif?.latitude ?? undefined;
  const effLng = longitude ?? exif?.longitude ?? undefined;

  // ── Build GPS-filtered species context ────────────────────────────────────
  const relevantSpecies = getSpeciesForLocation(effLat, effLng);
  const coast = effLat != null && effLng != null ? detectCoast(effLat, effLng) : null;
  const locationCtx = buildLocationContext(effLat, effLng);

  // Build species reference grouped by family, with morphology hints for better structural ID
  const familyGroups = new Map<string, FishSpecies[]>();
  for (const s of relevantSpecies) {
    const bucket = familyGroups.get(s.family) ?? [];
    bucket.push(s);
    familyGroups.set(s.family, bucket);
  }

  const speciesRef = Array.from(familyGroups.entries())
    .map(([family, members]) => {
      const lines = members.map(s => {
        const morph = speciesMorphologyMap[s.id] ?? s.morphology;
        const sizeTag = s.maxSizeCm === null ? 'size unverified' : `to ${s.maxSizeCm}cm`;
        const morphTag = morph ? ` | STRUCTURE: ${morph}` : '';
        return `  • ${s.name} (${s.scientificName}) | ${s.localName} | ${s.habitatCategory} | ${sizeTag}${morphTag}`;
      });
      return `[${family}]\n${lines.join('\n')}`;
    })
    .join('\n\n');

  // Species confirmed from anglers' reports are part of the list too.
  const discovered: DiscoveredSpecies[] = await loadDiscoveredSpecies();
  const discoveredRef = discovered.length
    ? `\n\n[Recorded by UAE anglers — confirmed from earlier reports]\n${discovered.map(s => `  • ${s.name} (${s.scientificName})${s.family ? ` | ${s.family}` : ''} | ${s.status}`).join('\n')}`
    : '';

  // ── System prompt ─────────────────────────────────────────────────────────
  const systemPrompt = `You are a senior marine biologist specialising in the fish fauna of the UAE, Arabian Gulf, and Gulf of Oman. You have decades of field experience identifying fish from angler beach photos.
Identify the fish in the photo. Respond ONLY with valid JSON — no markdown, no text outside the JSON object.
Where the fish was caught, when known, is given at the end of these instructions.

━━━ CRITICAL FIELD CONDITIONS ━━━
UAE beach fishing photos are taken immediately after landing. The fish is typically:
• Alive and thrashing on wet sand — coated in a layer of sand, mud, or algae
• Lying at an awkward angle; may be partially buried
• Shot quickly with a phone camera in harsh light

CONSEQUENCE: first judge whether the fish's skin is clean or dirty.
• DIRTY (sand, mud or algae on the body, washed-out beach shot): colour and fine pattern are unreliable. Identify from body structure and geometry.
• CLEAN (underwater, in the water, on a boat deck, in a hand or on a board, aquarium, fish market, or a clear photo of a screen): bold markings ARE reliable and often decisive. A row of dark round spots or blotches, vertical bars, bands, saddles, a golden/yellow body, or a black spot on the shoulder or tail separates species that share the same shape. Use them alongside structure.
Never rely on subtle colour shades alone; bold markings in a clean photo are not "colour alone".

━━━ STEP 1 — TRIAGE WHAT IS VISIBLE ━━━
Note which body parts you can actually resolve through the dirt/sand before classifying:
• RELIABLE EVEN WHEN DIRTY: body outline/silhouette, caudal fin shape, mouth shape, snout profile, eye position, body depth-to-length ratio
• OFTEN VISIBLE: dorsal fin count and general shape, head profile, pectoral fin length
• UNRELIABLE WHEN DIRTY, DECISIVE WHEN CLEAN: spots, blotches, bars, stripes, fin colour, overall body colour

━━━ STEP 2 — MEASURE THE SILHOUETTE ━━━
Estimate body depth / standard length (depth at deepest point ÷ length excluding tail):
  • > 0.45 → very deep/disc-shaped (deep Sparidae, Siganidae)
  • 0.30–0.45 → moderately deep (Haemulidae, most Lethrinidae, Serranidae)
  • 0.15–0.30 → elongated/fusiform (Mugilidae, Carangidae, Scombridae)
  • < 0.15 → very elongated (Sphyraenidae, Trichiuridae)
Also note: head size (large vs normal), caudal peduncle (slender vs thick), dorsal hump position.

━━━ STEP 3 — DIRT-RESISTANT STRUCTURAL FEATURES ━━━
Observe what IS visible:
• Snout: blunt/rounded vs pointed/conical vs depressed/flat
• Mouth: terminal/inferior/superior; size relative to head
• Eye: large vs small; high on head vs mid-lateral
• Dorsal fin: single continuous vs two separate fins; notched or smooth
• Caudal fin: deeply forked / lunate / emarginate / truncate / rounded — often mud-free
• Lateral line path: curves sharply downward (Carangidae), runs straight, or arched
• Preopercle edge: smooth vs serrated

━━━ STEP 4 — MATCH TO UAE SPECIES LIST ━━━
Known UAE species for this region (${relevantSpecies.length} species), grouped by family.
Each entry includes STRUCTURE hints — these are the key dirt-resistant features for that species.
ALWAYS check the STRUCTURE tag before choosing a match.

${speciesRef}${discoveredRef}

━━━ FAMILY DECISION TREE ━━━
1. Body extremely depressed/flat like a shovel → Platycephalidae (Indian Flathead)
2. Eel-like, no pectoral fins, ribbon fin → Muraenidae (Giant Moray)
3. Both jaws forming long needle beak → Belonidae (Needlefish) or Hemiramphidae (Halfbeak)
4. Suction disc on head → Echeneidae (Remora)
5. Fan-like huge pectoral fins + long dorsal spines → Scorpaenidae (Lionfish)
6. No scales + barbels around mouth → Ariidae (Sea Catfish)
7. Very elongated (<0.15 BD) + two separated dorsal fins + large toothed mouth → Sphyraenidae (Barracuda)
8. Torpedo + lunate tail + finlets + two dorsal fins → Scombridae (Mackerel/Tuna)
9. Elongated + flat broad head + isolated spines before second dorsal → Rachycentridae (Cobia)
10. Very deep disc (>0.45 BD) + greatly elongated 3rd/4th dorsal spines → Sparidae: Long-finned Sea Bream (Argyrops)
11. Very deep disc (>0.45 BD) + blunt rounded pompano head → Carangidae: Pompano
12. Deep oval (0.40–0.48 BD) + small rabbit mouth + visible dorsal/anal spines → Siganidae (Rabbitfish)
13. Deep oval (0.38–0.45 BD) + blunt snout + small terminal mouth → Sparidae (Seabream)
14. Moderate depth (0.30–0.38 BD) + large head + wide gaping terminal mouth + rounded/truncate tail → Serranidae (Grouper/Hammour)
15. Moderate depth (0.30–0.38 BD) + blunt snout + thick fleshy lips + small mouth → Haemulidae (Grunts/Sweetlips)
16. Moderate depth (0.30–0.38 BD) + pointed snout + medium-large mouth → Lutjanidae (Snappers) or Lethrinidae (Emperors)
    → Elongated very long beak-like snout → Longnose Emperor
    → Blunt stubby snout → Snubnose Emperor
    → Medium pointed snout + large canine teeth visible → Snapper
    → Medium pointed snout + fleshy lips + cheek scaleless → Emperor
17. Elongated (0.20–0.30 BD) + blunt head + thick fleshy lips → Mugilidae (Mullet)
18. Carangidae with a single row of 3–8 round dark spots or blotches along the side of a silvery, strongly compressed body:
    → Pointed head + large mouth reaching to or behind the eye → Queenfish (Scomberoides)
    → Blunt rounded head + small mouth + long sickle-shaped dorsal and anal fin lobes → Pompano / Dart (Trachinotus)
    A spotted silver jack is NOT Golden Trevally unless the body is also golden-yellow or has the fleshy toothless protrusible lips clearly visible.
19. Elongated (0.20–0.30 BD) + toothless fleshy protrusible lips + golden-yellow body (or dark vertical bars in juveniles) → Carangidae: Golden Trevally. When colour cannot be seen, rank Golden Trevally no higher than "medium" from shape alone.
20. Elongated (0.20–0.28 BD) + compressed + lateral line curves down + scutes → Carangidae (other Trevally/Jacks)
21. Slender elongated + lower caudal lobe with long trailing filament → Nemipteridae: Sultan Ibrahim

━━━ RESPONSE SCHEMA ━━━
Return top 5 candidates in descending confidence order:
{
  "candidates": [
    {
      "matched": true | false,
      "in_list": true | false,
      "species_name": "<exact name from species list above; or, only when in_list is false, the fish's accepted English common name; or null>",
      "scientific_name": "<scientific name, or null>",
      "family": "<family, e.g. Cichlidae, or null>",
      "confidence": "high" | "medium" | "low",
      "confidence_pct": <0.00–1.00>,
      "key_features": ["<4–6 short notes in plain angler's language, e.g. \"Slim, flat-sided body\", \"Pointed head with a big mouth\", \"Deeply forked tail\", \"Row of 5–6 dark spots along the side\">"],
      "reasoning": "<2–4 plain sentences an ordinary angler understands: what you see on this fish, why it points to this species, and what rules out the next one. No jargon or abbreviations such as BD, caudal, preopercle, lateral line; say body depth, tail, gill cover, the line along the side.>"
    }
  ],
  "overall_confidence": "high" | "medium" | "low",
  "uae_status": { "status": "native" | "introduced" | "not_expected" | "unknown", "reason": "<one plain sentence about the FIRST candidate: is it native to UAE waters (Arabian Gulf, Gulf of Oman, UAE fresh and brackish water), introduced here by people, or not expected here at all?>" },
  "image_quality": "good" | "acceptable" | "poor",
  "notes": "<any relevant observation, or null>"
}

Rules:
- Only set matched=true when confident the species name appears in the list above
- List up to 5 candidates, but only species that are genuinely possible for THIS fish (confidence_pct 0.20 or more). Fewer is fine; never pad the list with fish of a different shape or markings
- If unidentifiable, return one candidate with matched=false
- Never invent species. Prefer a listed species whenever this fish could be one; a dirty or blurry photo is never a reason to go outside the list
- Only when you are confident (confidence_pct 0.60 or more) that the fish is a real, named species that is NOT in the list above, return it as the FIRST candidate with matched=false, in_list=false, its accepted common name, scientific name and family. For listed species set in_list=true
- uae_status describes the first candidate. "introduced" means people brought it to the UAE (e.g. tilapia in fresh water); "not_expected" means its natural range is elsewhere; "native" means it naturally lives in UAE waters; "unknown" when unsure
- key_features MUST be an array of strings, not a single string
- Write key_features, reasoning and notes in plain everyday language for anglers, not scientific terms. Do your measuring privately; report what it means ("slim body", "deep, round body"), never numbers like BD ~0.18
- confidence_pct > 0.85 only when snout, mouth, body proportions, AND caudal fin are all clearly visible
- If fish is heavily sand-caked and only silhouette is visible, cap confidence_pct at 0.60
- Never let subtle colour shades alone drive the ranking; bold markings in a clean photo are valid evidence
- If the fish clearly belongs to a family but its markings match none of the listed species in that family, say so in notes and keep confidence_pct at or below 0.50, or return matched=false`;

  // Changes with every photo, so it sits after the cached instructions.
  const whereCaught = locationCtx || coast
    ? `\n━━━ WHERE THIS FISH WAS CAUGHT ━━━\n${locationCtx ? locationCtx + '\n' : ''}${coast ? `Focus on ${coast} species — the angler is fishing in this region.\n` : ''}`
    : '';

  // ── Image block ───────────────────────────────────────────────────────────
  const validMime = (mimeType ?? 'image/jpeg') as
    | 'image/jpeg'
    | 'image/png'
    | 'image/gif'
    | 'image/webp';

  const imageBlock: ImageBlockParam = imageBase64
    ? { type: 'image', source: { type: 'base64', media_type: validMime, data: imageBase64 } }
    : { type: 'image', source: { type: 'url', url: imageUrl! } };

  // ── Verified reference exemplars from our own species database ───────────
  const exemplars = await pickExemplars(relevantSpecies);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://uaeangler.com';
  const exemplarBlocks: Array<ImageBlockParam | { type: 'text'; text: string }> = exemplars.flatMap((s) => [
    {
      type: 'text' as const,
      text: `Reference exemplar — ${s.name} (${s.scientificName}), verified UAE database photo:`,
    },
    {
      type: 'image' as const,
      source: { type: 'url' as const, url: `${appUrl}${speciesPhotos[s.slug][0]}` },
    },
  ]);
  const exemplarPrompt = exemplars.length
    ? `\n━━━ VERIFIED REFERENCE EXEMPLARS ━━━\nAttached BEFORE the catch photo are ${exemplars.length} verified reference photos from our UAE species database (${exemplars.map((s) => s.name).join(', ')}). Compare the catch against them by structure — fin shapes, mouth geometry, body proportions — and, when the catch is clean, by bold markings too. Reference photos may show ideal coloration a dirty catch lacks; do not count missing colour against a dirty catch.\n`
    : '';

  // ── Claude Sonnet Vision ──────────────────────────────────────────────────
  let raw: string;
  let usage: Anthropic.Usage | null = null;
  try {
    const response = await client.messages.create({
      model: MODEL_VISION,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      // The instructions and species list are the same for every angler on a
      // coast, so they are cached; location, references and language follow.
      system: [
        { type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: whereCaught + exemplarPrompt + languageInstruction(answerLanguage(req.headers), 'every key_features entry, every reasoning and the notes') },
      ],
      messages: [
        {
          role: 'user',
          content: [
            ...exemplarBlocks,
            imageBlock,
            {
              type: 'text',
              text: 'This fish was just landed on a UAE beach — it may be coated in wet sand or mud. Identify it using structural features only (body proportions, snout, mouth, fin shapes). Return top 5 candidates as JSON only.',
            },
          ],
        },
      ],
    });
    raw = replyText(response);
    usage = response.usage;
  } catch (err) {
    console.error('[identify] Claude error:', err);
    return NextResponse.json({ error: 'AI service unavailable' }, { status: 502 });
  }

  // ── Parse response ────────────────────────────────────────────────────────
  let parsed: {
    candidates: Array<{
      matched: boolean;
      in_list?: boolean;
      species_name: string | null;
      scientific_name: string | null;
      family?: string | null;
      confidence: string;
      confidence_pct: number;
      key_features?: string | string[];
      reasoning: string;
    }>;
    overall_confidence: string;
    uae_status?: { status?: string; reason?: string } | null;
    image_quality?: string;
    notes?: string | null;
  };

  try {
    const clean = raw.replace(/```(?:json)?/g, '').trim();
    parsed = JSON.parse(clean);
  } catch {
    console.error('[identify] Failed to parse Claude response:', raw);
    await recordAiUsage(userId, 'identify', MODEL_VISION, usage, false);
    return NextResponse.json({ error: 'AI returned unreadable response' }, { status: 502 });
  }

  await recordAiUsage(userId, 'identify', MODEL_VISION, usage);

  // ── Resolve candidates → species objects ──────────────────────────────────
  const CONF_FALLBACK: Record<string, number> = { high: 0.85, medium: 0.60, low: 0.30 };

  const resolvedCandidates = (parsed.candidates ?? [])
    .map((c, idx) => {
      if (!c.species_name) return null;
      const pct = c.confidence_pct ?? CONF_FALLBACK[c.confidence] ?? 0.30;
      let species: FishSpecies | undefined;
      let listed = true;
      if (c.matched) {
        species = findKnownSpecies(fishSpecies, c.species_name, c.scientific_name) ?? findKnownSpecies(discovered, c.species_name, c.scientific_name);
      } else if (idx === 0 && c.in_list === false && c.scientific_name && pct >= REPORT_MIN_CONFIDENCE) {
        // A fish the AI is sure about that is not in our list yet: known from
        // a confirmed report if we have one, otherwise shown provisionally.
        species = findKnownSpecies(discovered, c.species_name, c.scientific_name)
          ?? provisionalSpecies(c.species_name, c.scientific_name, c.family ?? null);
        listed = Boolean(findKnownSpecies(discovered, c.species_name, c.scientific_name));
      }
      if (!species) return null;

      // Normalise key_features to string[] regardless of what Claude returns
      const rawFeatures = c.key_features;
      const key_features: string[] | null = Array.isArray(rawFeatures)
        ? rawFeatures
        : typeof rawFeatures === 'string' && rawFeatures.trim()
          ? rawFeatures.split(/[·•\n]/).map(f => f.trim()).filter(Boolean)
          : null;

      return {
        species,
        listed,
        family: c.family ?? null,
        confidence: c.confidence ?? 'low',
        confidence_pct: pct,
        key_features,
        reasoning: c.reasoning ?? '',
        rank: idx + 1,
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)
    // Show the top match plus only alternatives that are genuinely plausible.
    .filter((c, i) => i === 0 || c.confidence_pct >= MIN_ALTERNATIVE_PCT)
    .map((c, i) => ({ ...c, rank: i + 1 }));

  const uaeStatus: UaeStatus = UAE_STATUSES.includes(parsed.uae_status?.status as UaeStatus) ? parsed.uae_status!.status as UaeStatus : 'unknown';

  // ── Write audit row (authed users only) ──────────────────────────────────
  // Uses service role because identify_audits has no INSERT policy — clients
  // must not be able to forge audit rows to later redeem on a catch.
  async function recordAudit(
    status: 'identified' | 'unnamed',
    species: string | null,
    scientificName: string | null,
    confidencePct: number | null,
    candidates: unknown,
  ): Promise<string | null> {
    const admin = adminSupabase();
    const { data, error } = await admin
      .from('identify_audits')
      .insert({
        user_id:         userId,
        status,
        species,
        scientific_name: scientificName,
        confidence_pct:  confidencePct,
        candidates,
        latitude:        effLat ?? null,
        longitude:       effLng ?? null,
        image_url:       imageUrl ?? null,
      })
      .select('id')
      .single();
    if (error) {
      console.error('[identify] audit insert failed:', error);
      return null;
    }
    return data.id;
  }

  // ── Return identified result ──────────────────────────────────────────────
  if (resolvedCandidates.length > 0) {
    const top = resolvedCandidates[0];
    const identifyId = await recordAudit(
      'identified',
      top.species.name,
      top.species.scientificName,
      top.confidence_pct,
      resolvedCandidates.map(c => ({
        species: c.species.name,
        scientific_name: c.species.scientificName,
        confidence_pct: c.confidence_pct,
        rank: c.rank,
      })),
    );

    // Only Premium members reach this point, so they get the full ranked list.
    const publicCandidates = resolvedCandidates.map(({ listed: _listed, family: _family, ...c }) => c);

    // ── New or non-native species: flag for review ────────────────────────
    // A fish missing from our list, or one that should not be here, becomes a
    // private report an admin confirms before it is added to the database.
    let discovery: { kind: string; report_id: string; species: string; scientific_name: string; uae_status: UaeStatus } | null = null;
    const inDatabase = !('provisional' in top.species) && (top.listed || 'discovered' in top.species);
    const kind = discoveryKind(inDatabase, uaeStatus, top.confidence_pct);
    if (kind && top.species.scientificName) {
      const photoUrl = imageUrl ?? (imageBase64 ? await storeReportPhoto(imageBase64, mimeType) : null);
      const reportId = await recordSpeciesReport({
        userId, auditId: identifyId, species: top.species.name, scientificName: top.species.scientificName,
        family: top.family ?? (top.species.family || null), confidence: top.confidence_pct, kind,
        assessment: { uae_status: uaeStatus, reason: parsed.uae_status?.reason ?? null, notes: parsed.notes ?? null, reasoning: top.reasoning, key_features: top.key_features, coast, in_database: inDatabase },
        photoUrl, latitude: effLat ?? null, longitude: effLng ?? null,
      });
      if (reportId) discovery = { kind, report_id: reportId, species: top.species.name, scientific_name: top.species.scientificName, uae_status: uaeStatus };
    }

    return NextResponse.json({
      status:           'identified',
      identify_id:      identifyId,
      // Primary fields — backward compatible with older mobile clients
      species:          top.species,
      confidence:       top.confidence,
      confidence_pct:   top.confidence_pct,
      reasoning:        top.reasoning,
      // Extended fields — used by updated mobile clients
      candidates:       publicCandidates,
      location_context: coast ? `${coast}, UAE` : null,
      image_quality:    parsed.image_quality ?? null,
      notes:            parsed.notes ?? null,
      premium:          true,
      // Ocean Sentinel metadata loop
      exif:             exif,
      reference_exemplars: exemplars.map((s) => s.name),
      // Field data: a fish not in our list, or a non-native one, was flagged for review
      discovery,
      uae_status:       { status: uaeStatus, reason: parsed.uae_status?.reason ?? null },
    });
  }

  // ── No match — generate unnamed key ──────────────────────────────────────
  const unnamed_key = await generateUnnamedKey(userToken);
  const identifyId = await recordAudit(
    'unnamed',
    null,
    null,
    null,
    parsed.candidates ?? [],
  );
  return NextResponse.json({
    status:           'unnamed',
    identify_id:      identifyId,
    unnamed_key,
    confidence:       parsed.overall_confidence ?? 'low',
    reasoning:        parsed.candidates?.[0]?.reasoning ?? 'Species not found in UAE database',
    location_context: coast ? `${coast}, UAE` : null,
    image_quality:    parsed.image_quality ?? null,
    notes:            parsed.notes ?? null,
    premium:          true,
    discovery:        null,
  });
}
