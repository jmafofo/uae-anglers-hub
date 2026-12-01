import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { hasDoc, missingForBoat, operatorAction, slugify, type Doc } from '@/lib/charter-portal';
import { paymentsOpen } from '@/lib/charter-payments';
import { sendCharterReviewAlert } from '@/lib/email';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const db = getSupabaseAdmin(), me = auth.user.id;
  const [op, docs, boats] = await Promise.all([
    db.from('charter_operators').select('business_name,contact_name,phone,trade_licence_no,status,review_note,payouts_ready').eq('user_id', me).maybeSingle(),
    db.from('charter_operator_documents').select('id,kind,charter_id,status,expires_on,note').eq('user_id', me).neq('status', 'replaced').order('uploaded_at', { ascending: false }),
    db.from('charters').select('id,slug,name,location,emirate,coast,description,meeting_point,boat_length_ft,boat_year,capacity,target_species,photo_urls,deposit_percent,instant_book,notice_hours,status,review_note').eq('operator_id', me).order('created_at'),
  ]);
  if (op.error || docs.error || boats.error) return fail('Your charter account is unavailable. Please try again.', 503);
  const ids = boats.data.map(b => b.id);
  const [trips, blocks] = ids.length ? await Promise.all([
    db.from('charter_trips').select('id,charter_id,name,hours,start_time,price_fils,max_guests,included').in('charter_id', ids).eq('is_active', true).order('price_fils'),
    db.from('charter_blocks').select('id,charter_id,starts_on,ends_on').in('charter_id', ids).gte('ends_on', new Date().toISOString().slice(0, 10)).order('starts_on'),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  if (trips.error || blocks.error) return fail('Your charter account is unavailable. Please try again.', 503);
  return NextResponse.json({ payoutsOpen: paymentsOpen(), operator: op.data, documents: docs.data, boats: boats.data.map(b => ({ ...b, trips: trips.data.filter(t => t.charter_id === b.id), blocks: blocks.data.filter(x => x.charter_id === b.id) })) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req); if (!auth.ok) return auth.response;
  const parsed = operatorAction.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the form.');
  const b = parsed.data, db = getSupabaseAdmin(), me = auth.user.id;
  const { data: op, error: opError } = await db.from('charter_operators').select('status,business_name').eq('user_id', me).maybeSingle();
  if (opError) return fail('Please try again.', 503);

  if (b.action === 'profile') {
    if (op && !['draft', 'rejected'].includes(op.status)) return fail('These details are locked after you submit. Email info@uaeangler.com to change them.', 409);
    const row = { business_name: b.businessName, contact_name: b.contactName, phone: b.phone, trade_licence_no: b.tradeLicenceNo };
    const { error } = op ? await db.from('charter_operators').update(row).eq('user_id', me).in('status', ['draft', 'rejected']) : await db.from('charter_operators').insert({ user_id: me, ...row });
    return error ? fail('Could not save.', 503) : NextResponse.json({ ok: true });
  }
  if (!op) return fail('Add your business details first.', 409);
  if (op.status === 'suspended') return fail('Your account is suspended. Email info@uaeangler.com.', 403);

  if (b.action === 'submit') {
    const { data: docs, error: e } = await db.from('charter_operator_documents').select('id,kind,charter_id,status,expires_on,note').eq('user_id', me);
    if (e) return fail('Please try again.', 503);
    const today = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
    if (!hasDoc(docs as Doc[], 'trade_licence', null, today)) return fail('Upload your trade licence, in date.', 409);
    const { data: fleet, error: fleetError } = await db.from('charters').select('id,name').eq('operator_id', me);
    if (fleetError) return fail('Please try again.', 503);
    if (!fleet.length) return fail('Add at least one boat first.', 409);
    if (!fleet.some(x => !missingForBoat(docs as Doc[], x.id, today).length)) return fail(`Still needed for ${fleet[0].name}, in date: ${missingForBoat(docs as Doc[], fleet[0].id, today).join(', ')}.`, 409);
    const { data, error } = await db.from('charter_operators').update({ status: 'submitted', submitted_at: new Date().toISOString(), review_note: null }).eq('user_id', me).in('status', ['draft', 'rejected']).select('user_id');
    if (error) return fail('Could not submit.', 503);
    if (!data.length) return fail('Already submitted.', 409);
    await sendCharterReviewAlert(`Operator: ${op.business_name}`).catch(x => console.error('[charter alert]', x instanceof Error ? x.message : 'failed'));
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'boat') {
    const row = { name: b.name, location: b.marina, emirate: b.emirate, coast: b.coast, description: b.description, meeting_point: b.meetingPoint, boat_length_ft: b.lengthFt, boat_year: b.year, capacity: b.guests, target_species: b.species, deposit_percent: b.depositPercent, instant_book: b.instantBook, notice_hours: b.noticeHours };
    if (b.id) {
      // Changing what guests see sends a live boat back for review.
      const { data: old, error: e } = await db.from('charters').select('status,name,location,description').eq('id', b.id).eq('operator_id', me).maybeSingle();
      if (e) return fail('Please try again.', 503);
      if (!old) return fail('Boat not found.', 404);
      const again = ['published', 'paused'].includes(old.status) && (old.name !== b.name || old.location !== b.marina || old.description !== b.description);
      const { error } = await db.from('charters').update({ ...row, ...(again ? { status: 'submitted' } : {}) }).eq('id', b.id).eq('operator_id', me);
      if (error) return fail('Could not save.', 503);
      if (again) await sendCharterReviewAlert(`Changed boat: ${b.name}`).catch(() => {});
      return NextResponse.json({ ok: true, id: b.id, review: again });
    }
    const { count } = await db.from('charters').select('id', { count: 'exact', head: true }).eq('operator_id', me);
    if ((count ?? 0) >= 20) return fail('You can list up to 20 boats.', 409);
    const { data, error } = await db.from('charters').insert({ ...row, operator_id: me, slug: `${slugify(b.name) || 'boat'}-${crypto.randomUUID().slice(0, 6)}`, country: 'UAE', charter_type: [] }).select('id').single();
    return error ? fail('Could not save.', 503) : NextResponse.json({ ok: true, id: data.id });
  }

  // Everything below belongs to one of this operator's boats.
  const boatId = b.action === 'boatStatus' || b.action === 'photoRemove' ? b.id : b.boatId;
  const { data: boat, error: boatError } = await db.from('charters').select('id,name,status,photo_urls,capacity').eq('id', boatId).eq('operator_id', me).maybeSingle();
  if (boatError) return fail('Please try again.', 503);
  if (!boat) return fail('Boat not found.', 404);

  if (b.action === 'boatStatus') {
    const allowed = { submitted: ['draft', 'rejected'], paused: ['published'], published: ['paused'] }[b.status];
    if (!allowed.includes(boat.status)) return fail('That change is not possible now.', 409);
    if (b.status !== 'paused' && op.status !== 'approved') return fail('Your business must be approved first.', 409);
    if (b.status === 'submitted') {
      const { data: docs, error: docError } = await db.from('charter_operator_documents').select('id,kind,charter_id,status,expires_on,note').eq('user_id', me);
      if (docError) return fail('Please try again.', 503);
      const missing = missingForBoat(docs as Doc[], boatId, new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10));
      if (missing.length) return fail(`Still needed for this boat, in date: ${missing.join(', ')}.`, 409);
      const { count, error } = await db.from('charter_trips').select('id', { count: 'exact', head: true }).eq('charter_id', boatId).eq('is_active', true);
      if (error) return fail('Please try again.', 503);
      if (!count || !boat.photo_urls?.length) return fail('Add at least one photo and one trip first.', 409);
    }
    const { data, error } = await db.from('charters').update({ status: b.status, review_note: null }).eq('id', boatId).eq('operator_id', me).eq('status', boat.status).select('id');
    if (error) return error.code === 'P0001' ? fail(`${error.message}.`, 409) : fail('Could not save.', 503);
    if (!data.length) return fail('This boat changed meanwhile. Reload the page.', 409);
    if (b.status === 'submitted') await sendCharterReviewAlert(`Boat: ${boat.name}`).catch(x => console.error('[charter alert]', x instanceof Error ? x.message : 'failed'));
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'photoRemove') {
    const keep = (boat.photo_urls ?? []).filter((u: string) => u !== b.url);
    if (boat.status !== 'draft' && boat.status !== 'rejected' && !keep.length) return fail('Keep at least one photo.', 409);
    const { error } = await db.from('charters').update({ photo_urls: keep }).eq('id', boatId).eq('operator_id', me);
    if (error) return fail('Could not save.', 503);
    const path = b.url.split('/charter-photos/')[1];
    if (path?.startsWith(`${me}/`) && !path.includes('..')) await db.storage.from('charter-photos').remove([path]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'trip') {
    if (b.guests > (boat.capacity ?? 50)) return fail(`This boat takes up to ${boat.capacity} guests.`);
    const row = { name: b.name, hours: b.hours, start_time: b.startTime, price_fils: Math.round(b.priceAed * 100), max_guests: b.guests, included: b.included };
    const { error } = b.id ? await db.from('charter_trips').update(row).eq('id', b.id).eq('charter_id', boatId) : await db.from('charter_trips').insert({ ...row, charter_id: boatId });
    if (error) return fail('Could not save.', 503);
  } else if (b.action === 'tripRemove') {
    const { error } = await db.from('charter_trips').update({ is_active: false }).eq('id', b.id).eq('charter_id', boatId);
    if (error) return fail('Could not save.', 503);
  } else if (b.action === 'block') {
    const { error } = await db.from('charter_blocks').insert({ charter_id: boatId, starts_on: b.from, ends_on: b.to });
    return error ? fail('Could not save.', 503) : NextResponse.json({ ok: true });
  } else {
    const { error } = await db.from('charter_blocks').delete().eq('id', b.id).eq('charter_id', boatId);
    return error ? fail('Could not save.', 503) : NextResponse.json({ ok: true });
  }
  // The "from" price on the listing follows the cheapest trip.
  const { data: cheapest } = await db.from('charter_trips').select('price_fils').eq('charter_id', boatId).eq('is_active', true).order('price_fils').limit(1).maybeSingle();
  const { error: priceError } = await db.from('charters').update({ price_aed: cheapest ? Math.round(cheapest.price_fils / 100) : null, ...(!cheapest && boat.status === 'published' ? { status: 'paused' } : {}) }).eq('id', boatId);
  if (priceError) return fail('Saved, but the listing price could not be updated.', 503);
  return NextResponse.json({ ok: true });
}
