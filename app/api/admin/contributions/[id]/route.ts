/**
 * POST /api/admin/contributions/[id]  — approve or reject a spot proposal
 *
 * Body (JSON):
 *   action       'approve' | 'reject'   required
 *   admin_notes? string                 optional
 *   slug?        string                 required for approve, unique — falls
 *                                        back to slugified name if omitted
 *   name?        string                 optional — tidy the angler's name
 *
 * On approve:
 *   - inserts a new row in `spots` (verified=true) with the angler's
 *     description, photo, how to get there and best time, translated
 *   - adds the parking or launch point the angler marked, as a waypoint
 *   - refreshes the spot lists on the site and in the app
 *   - marks the contribution approved and links approved_spot_id
 *
 * On reject:
 *   - marks the contribution rejected with admin_notes
 *
 * Approvals use the service-role client because the `spots`
 * table intentionally has no INSERT policy (see migration).
 * The caller is still authenticated + admin-checked via RLS.
 *
 * Auth: Bearer token required + profiles.is_admin.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getUserSupabase } from '@/lib/api-auth';
import { createClient } from '@supabase/supabase-js';
import { revalidateTag, revalidatePath } from 'next/cache';
import { SPOTS_TAG } from '@/lib/community-spots';
import { translateSpotText } from '@/lib/field-data-translate';

type Params = { params: Promise<{ id: string }> };

function slugify(s: string) {
  return s.toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function adminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const sb = getUserSupabase(auth.token);

  const { data: me } = await sb
    .from('profiles')
    .select('is_admin')
    .eq('id', auth.user.id)
    .single();
  if (!me?.is_admin) {
    return NextResponse.json({ error: 'Admin only' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const action = String(body.action ?? '');
  const adminNotes = body.admin_notes == null ? null : String(body.admin_notes).slice(0, 500);
  const slugOverride = body.slug == null ? null : String(body.slug).trim() || null;
  const nameOverride = body.name == null ? null : String(body.name).trim().slice(0, 80) || null;

  if (!['approve', 'reject'].includes(action)) {
    return NextResponse.json({ error: "action must be 'approve' or 'reject'" }, { status: 400 });
  }

  const { data: proposal, error: fetchErr } = await sb
    .from('spot_contributions')
    .select('*')
    .eq('id', id)
    .single();
  if (fetchErr || !proposal) {
    return NextResponse.json({ error: 'Contribution not found' }, { status: 404 });
  }
  if (proposal.status !== 'pending') {
    return NextResponse.json({ error: `Already ${proposal.status}` }, { status: 409 });
  }

  if (action === 'reject') {
    const { error } = await sb
      .from('spot_contributions')
      .update({
        status: 'rejected',
        admin_notes: adminNotes,
        reviewed_by: auth.user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) {
      console.error('[admin/contributions]', error);
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  const name = nameOverride ?? proposal.name;
  const slug = slugOverride ?? slugify(name);
  if (!slug) return NextResponse.json({ error: 'Could not derive slug' }, { status: 400 });

  const admin = adminSupabase();

  const { data: existing } = await admin
    .from('spots')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (existing) {
    return NextResponse.json(
      { error: `Slug "${slug}" already taken — pass a unique slug in the body` },
      { status: 409 },
    );
  }

  const { data: newSpot, error: insErr } = await admin
    .from('spots')
    .insert({
      slug,
      name,
      emirate: proposal.emirate,
      center_lat: proposal.latitude,
      center_lon: proposal.longitude,
      access_type: proposal.access_type,
      default_species: proposal.target_species ?? [],
      default_access: proposal.access_notes ?? null,
      best_time: proposal.best_time ?? null,
      description: proposal.description ?? null,
      photo_url: proposal.photo_url ?? null,
      translations: await translateSpotText({ name, emirate: proposal.emirate, description: proposal.description, access: proposal.access_notes, bestTime: proposal.best_time }),
      verified: true,
      created_by: proposal.user_id,
    })
    .select('id, slug')
    .single();
  if (insErr) {
    console.error('[admin/contributions]', insErr);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }

  const { error: updErr } = await admin
    .from('spot_contributions')
    .update({
      status: 'approved',
      admin_notes: adminNotes,
      reviewed_by: auth.user.id,
      reviewed_at: new Date().toISOString(),
      approved_spot_id: newSpot.id,
    })
    .eq('id', id);
  if (updErr) {
    console.error('[admin/contributions]', updErr);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }

  // Where the angler left the car or launched: the first step of the directions.
  if (proposal.parking_lat != null && proposal.parking_lon != null) {
    const boat = /boat|kayak|launch|offshore|deep sea/i.test(proposal.access_type ?? '');
    const { error: wpErr } = await admin.from('spot_waypoints').insert({
      spot_id: newSpot.id, user_id: proposal.user_id, latitude: proposal.parking_lat, longitude: proposal.parking_lon,
      kind: boat ? 'launch' : 'parking', label: boat ? 'Launch point' : 'Parking', verified: true,
    });
    if (wpErr) console.error('[admin/contributions] parking', wpErr.message);
  }

  revalidateTag(SPOTS_TAG, { expire: 0 });
  revalidatePath('/spots');
  return NextResponse.json({ ok: true, status: 'approved', spot: newSpot });
}
