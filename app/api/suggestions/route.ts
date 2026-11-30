/**
 * GET  /api/suggestions?status=&category=&sort=&limit=
 * POST /api/suggestions
 *
 * Public feedback board.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { requireAuthUniversal } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { deliverSuggestions } from '@/lib/suggestion-delivery';

const MAX_PER_DAY = 5;

const VALID_STATUS = ['pending', 'under_review', 'planned', 'implemented', 'declined'];
const VALID_CATEGORY = ['feature', 'bug', 'improvement', 'content', 'other'];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const category = searchParams.get('category');
  const sort = searchParams.get('sort') ?? 'votes';
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 100);

  const admin = getSupabaseAdmin();
  let q = admin
    .from('suggestions')
    .select('id, user_id, title, body, category, status, votes, created_at')
    .limit(limit);

  if (status && VALID_STATUS.includes(status)) {
    q = q.eq('status', status);
  }
  if (category && VALID_CATEGORY.includes(category)) {
    q = q.eq('category', category);
  }
  if (sort === 'newest') {
    q = q.order('created_at', { ascending: false });
  } else {
    q = q.order('votes', { ascending: false });
  }

  const { data: suggestions, error } = await q;
  if (error) {
    console.error('[suggestions] list', error);
    return NextResponse.json({ error: 'Failed to load suggestions' }, { status: 500 });
  }

  // Fetch author profiles separately to avoid fragile PostgREST joins
  const userIds = [...new Set((suggestions ?? []).map((s: { user_id: string }) => s.user_id))];
  let profiles: Record<string, { username: string; display_name: string | null; avatar_url: string | null }> = {};
  if (userIds.length > 0) {
    const { data: profs } = await admin
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', userIds);
    for (const p of profs ?? []) {
      const profile = p as { id: string; username: string; display_name: string | null; avatar_url: string | null };
      profiles[profile.id] = profile;
    }
  }

  const suggestionsWithProfiles = (suggestions ?? []).map((s: { user_id: string }) => ({
    ...s,
    profiles: profiles[s.user_id] ?? null,
  }));

  // Get current user's votes if authenticated
  let myVotes: string[] = [];
  const auth = await requireAuthUniversal(req);
  if (auth.ok && auth.user) {
    const { data: votes } = await admin
      .from('suggestion_votes')
      .select('suggestion_id')
      .eq('user_id', auth.user.id);
    myVotes = (votes ?? []).map((v: { suggestion_id: string }) => v.suggestion_id);
  }

  return NextResponse.json({ suggestions: suggestionsWithProfiles, myVotes });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthUniversal(req);
  if (!auth.ok) {
    console.error('[suggestions] auth failed', auth);
    return auth.response;
  }

  const payload = await req.json().catch(() => ({}));
  const title = String(payload.title ?? '').trim();
  const text = String(payload.body ?? '').trim() || null;
  const category = VALID_CATEGORY.includes(payload.category) ? payload.category : 'feature';

  if (!title || title.length < 5 || title.length > 200) {
    return NextResponse.json({ error: 'Title must be 5–200 characters' }, { status: 400 });
  }
  if (text && text.length > 2000) {
    return NextResponse.json({ error: 'Description max 2000 characters' }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();

    // Every suggestion is emailed to support, so cap how many one member can send.
    const { count } = await admin
      .from('suggestions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', auth.user.id)
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
    if ((count ?? 0) >= MAX_PER_DAY) {
      return NextResponse.json({ error: `You can send up to ${MAX_PER_DAY} suggestions a day. Please try again tomorrow.` }, { status: 429 });
    }

    // Prevent duplicate submissions (same title within 24h)
    const { data: recent } = await admin
      .from('suggestions')
      .select('id')
      .eq('user_id', auth.user.id)
      .eq('title', title)
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .limit(1);

    if (recent && recent.length > 0) {
      return NextResponse.json(
        { error: 'You already submitted this idea recently. Please wait 24 hours or edit your existing suggestion.' },
        { status: 409 }
      );
    }

    const { error } = await admin
      .from('suggestions')
      .insert({ user_id: auth.user.id, title, body: text, category });

    if (error) {
      console.error('[suggestions] create', JSON.stringify(error));
      return NextResponse.json({ error: 'Your suggestion could not be saved. Please try again.' }, { status: 500 });
    }

    // Already saved; if this fails the scheduled job sends it within the hour.
    after(() => deliverSuggestions().catch((e) => console.error('[suggestions] delivery', e)));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[suggestions] create exception', err);
    return NextResponse.json({ error: 'Your suggestion could not be saved. Please try again.' }, { status: 500 });
  }
}
