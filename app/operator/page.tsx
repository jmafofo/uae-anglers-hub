/* eslint-disable @next/next/no-img-element */
'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { BOAT_DOCUMENTS, CANCELLATION_TEXT, DOCUMENTS, OPERATOR_TERMS, type Doc, depositSplit, type DocKind } from '@/lib/charter-portal';
import { EMIRATES } from '@/lib/emirates';

type Trip = { id: string; name: string; hours: number; start_time: string; price_fils: number; max_guests: number; included: string };
type Block = { id: string; starts_on: string; ends_on: string };
type Boat = { id: string; slug: string; name: string; location: string; emirate: string; coast: string; description: string | null; meeting_point: string | null; boat_length_ft: number | null; boat_year: number | null; capacity: number | null; target_species: string[] | null; photo_urls: string[] | null; deposit_percent: number; instant_book: boolean; notice_hours: number; status: string; review_note: string | null; trips: Trip[]; blocks: Block[] };
type Data = { payoutsOpen?: boolean; operator: { business_name: string; contact_name: string; phone: string; trade_licence_no: string; status: string; review_note: string | null; payouts_ready?: boolean } | null; documents: Doc[]; boats: Boat[] };
type Act = (body: Record<string, unknown>) => Promise<boolean>;

const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';
const card = 'mt-6 rounded-2xl border border-slate-200 bg-white p-6';
const STATUS: Record<string, string> = { draft: 'Not submitted', submitted: 'Waiting for approval', approved: 'Approved', rejected: 'Changes needed', suspended: 'Suspended', published: 'Live', paused: 'Paused' };
const aed = (fils: number) => `AED ${(fils / 100).toLocaleString('en-AE', { maximumFractionDigits: 2 })}`;
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const values = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block text-sm">{label}<input {...props} className={field} />{hint && <span className="mt-1 block text-slate-600">{hint}</span>}</label>;
}

export default function OperatorPortal() {
  const [data, setData] = useState<Data | null>(null), [state, setState] = useState<'loading' | 'out' | 'error' | 'ready'>('loading'), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await fetch('/api/operator', { headers: await getAuthHeaders() });
    if (r.status === 401) return setState('out');
    if (!r.ok) return setState('error');
    setData(await r.json()); setState('ready');
  }, []);
  useEffect(() => { load().catch(() => setState('error')); }, [load]);
  const send = async (url: string, init: RequestInit): Promise<boolean> => {
    setBusy(true); setNote('');
    try {
      const r = await fetch(url, { method: 'POST', ...init }), d = await r.json();
      if (!r.ok) throw new Error(d.error);
      await load(); setNote(d.review ? 'Saved. The changes are waiting for approval.' : 'Saved.'); return true;
    } catch (e) { setNote(e instanceof Error && e.message ? e.message : 'That did not work. Please try again.'); return false; } finally { setBusy(false); }
  };
  const act: Act = async body => send('/api/operator', { headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(body) });
  const upload = async (url: string, form: FormData) => send(url, { headers: await getAuthHeaders(), body: form });

  const openPayouts = async () => {
    setBusy(true); setNote('');
    try { const r = await fetch('/api/operator/payouts', { method: 'POST', headers: await getAuthHeaders() }), d = await r.json(); if (!r.ok) throw new Error(d.error); window.location.assign(d.url); }
    catch (e) { setNote(e instanceof Error && e.message ? e.message : 'Please try again.'); setBusy(false); }
  };
  const op = data?.operator, editable = !op || ['draft', 'rejected'].includes(op.status);
  return <main className="min-h-screen bg-slate-50 px-5 pb-24 pt-28 text-slate-900"><div className="mx-auto max-w-4xl">
    <p className="coastal-eyebrow">Charter operators</p>
    <h1 className="mt-2 font-serif text-4xl text-[#15313f]">{op ? op.business_name : 'Register your charter'}</h1>
    {state === 'loading' && <p className="mt-8" role="status">Loading…</p>}
    {state === 'error' && <p className="mt-8" role="alert">Your charter account is unavailable. Please try again.</p>}
    {state === 'out' && <div className={card}><p>List your boat with your own trips and prices. When online booking opens, guests will pay a deposit of at least 25%. {OPERATOR_TERMS}</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/signup?next=/operator" className="coastal-button">Create an account</Link><Link href="/login?next=/operator" className="coastal-button secondary">Sign in</Link></div></div>}
    {state === 'ready' && data && <>
      {op?.status === 'approved' && <p className="mt-3"><Link href="/charter-bookings" className="coastal-button secondary">Bookings and messages</Link></p>}
      {op && <p className="mt-3 font-medium">{STATUS[op.status]}{op.review_note && <span className="block font-normal text-slate-700">{op.review_note}</span>}</p>}
      <section className={card}><h2 className="font-serif text-2xl">1. Your business</h2>
        {editable ? <form key={op?.status ?? 'new'} className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={e => { const v = values(e); act({ action: 'profile', ...v }); }}>
          <Field label="Business name, as on the trade licence" name="businessName" required maxLength={100} defaultValue={op?.business_name} />
          <Field label="Trade licence number" name="tradeLicenceNo" required maxLength={60} defaultValue={op?.trade_licence_no} />
          <Field label="Contact person" name="contactName" required maxLength={100} autoComplete="name" defaultValue={op?.contact_name} />
          <Field label="Mobile" name="phone" type="tel" required placeholder="+971501234567" autoComplete="tel" hint="Guests never see this before a confirmed booking." defaultValue={op?.phone} />
          <div className="sm:col-span-2"><button disabled={busy} className="coastal-button disabled:opacity-50">Save</button></div>
        </form> : <p className="mt-3 text-slate-700">Trade licence {op!.trade_licence_no}. To change these details, email <a className="text-teal-800 underline" href="mailto:info@uaeangler.com">info@uaeangler.com</a>.</p>}
      </section>
      {op && <section className={card}><h2 className="font-serif text-2xl">2. Trade licence</h2><p className="mt-1 text-sm text-slate-600">PDF, JPG or PNG, under 4 MB. Only our reviewers can open it.</p>
        <DocForm kind="trade_licence" docs={data.documents} busy={busy} upload={upload} />
      </section>}
      {op && <section><h2 className="mt-10 font-serif text-2xl">3. Boats</h2><p className="mt-1 text-sm text-slate-600">Add at least one boat with its certificates and captain’s licence before you submit. A boat goes live once your business and the boat are approved.</p>
        {data.boats.map(b => <BoatCard key={b.id} b={b} docs={data.documents.filter(d => d.charter_id === b.id)} act={act} upload={upload} busy={busy} />)}
        <details className={card}><summary className="cursor-pointer font-medium text-teal-800">Add a boat</summary><BoatForm key={data.boats.length} act={act} busy={busy} /></details>
      </section>}
      {op && editable && <section className={card}><h2 className="font-serif text-2xl">4. Submit</h2><p className="mt-1 text-sm text-slate-600">We check your documents before you are admitted.</p><button disabled={busy} onClick={() => act({ action: 'submit' })} className="coastal-button mt-4 disabled:opacity-50">Submit for approval</button></section>}
      {op?.status === 'approved' && data.payoutsOpen && <section className={card}><h2 className="font-serif text-2xl">Getting paid</h2><p className="mt-1 text-slate-700">{op.payouts_ready ? 'Your payout account is ready.' : 'Add your bank and identity details on Stripe’s secure form. UAEAngler does not see or store them. Have your trade licence, memorandum of association, proof of bank account, owners’ passports and, if you act for the company, its authorisation.'}</p>
        <p className="mt-2 text-sm text-slate-700">{OPERATOR_TERMS}</p><button disabled={busy} onClick={openPayouts} className="coastal-button secondary mt-4 disabled:opacity-50">{op.payouts_ready ? 'Update on Stripe' : 'Set up payouts'}</button></section>}
    </>}
    <p role="status" aria-live="polite" className={note ? 'fixed inset-x-4 bottom-4 z-40 mx-auto max-w-xl rounded-xl bg-[#15313f] p-4 text-center text-white shadow-lg' : 'sr-only'}>{note}</p>
  </div></main>;
}

const DOC_STATUS = { pending: 'waiting for approval', approved: 'approved', rejected: 'changes needed', replaced: '' };
function DocForm({ kind, docs, boatId, busy, upload }: { kind: DocKind; docs: Doc[]; boatId?: string; busy: boolean; upload: (url: string, f: FormData) => Promise<boolean> }) {
  const mine = docs.filter(d => d.kind === kind);
  return <div className="border-t border-slate-200 py-4 first-of-type:border-0"><p className="font-medium">{DOCUMENTS[kind]}{!mine.length && <span className="font-normal text-slate-600"> needed</span>}</p>
    {mine.map(d => <p key={d.id} className="text-sm text-slate-700">{day(d.expires_on)}: {DOC_STATUS[d.status]}{d.note && `. ${d.note}`}</p>)}
    <form className="mt-2 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); f.set('kind', kind); if (boatId) f.set('boatId', boatId); upload('/api/operator/documents', f); e.currentTarget.reset(); }}>
      <label className="text-sm">File<input type="file" name="file" required accept="application/pdf,image/jpeg,image/png" className="mt-1 block max-w-60 text-sm" /></label>
      <label className="text-sm">Expires<input type="date" name="expires" required className={field} /></label>
      <button disabled={busy} className="coastal-button secondary disabled:opacity-50">{mine.length ? 'Upload a new one' : 'Upload'}</button></form></div>;
}

function BoatForm({ b, act, busy }: { b?: Boat; act: Act; busy: boolean }) {
  return <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={e => { const v = values(e); act({ action: 'boat', ...(b ? { id: b.id } : {}), name: v.name, marina: v.marina, emirate: v.emirate, coast: v.coast, description: v.description, meetingPoint: v.meetingPoint, lengthFt: Number(v.lengthFt), year: Number(v.year), guests: Number(v.guests), species: v.species.split(',').map(s => s.trim()).filter(Boolean), depositPercent: Number(v.depositPercent), instantBook: v.instantBook === 'on', noticeHours: Number(v.noticeHours) }); }}>
    <Field label="Boat name" name="name" required minLength={3} maxLength={80} defaultValue={b?.name} />
    <Field label="Home marina" name="marina" required maxLength={80} defaultValue={b?.location} />
    <label className="block text-sm">Emirate<select name="emirate" required defaultValue={b?.emirate ?? ''} className={field}><option value="" disabled>Choose</option>{EMIRATES.map(x => { const n = typeof x === 'string' ? x : (x as { name: string }).name; return <option key={n}>{n}</option>; })}</select></label>
    <label className="block text-sm">Coast<select name="coast" defaultValue={b?.coast ?? 'Persian Gulf'} className={field}><option value="Persian Gulf">Arabian Gulf</option><option>Gulf of Oman</option></select></label>
    <Field label="Length in feet" name="lengthFt" type="number" min={10} max={300} required defaultValue={b?.boat_length_ft ?? ''} />
    <Field label="Year built" name="year" type="number" min={1960} max={2100} required defaultValue={b?.boat_year ?? ''} />
    <Field label="Most guests" name="guests" type="number" min={1} max={50} required defaultValue={b?.capacity ?? ''} />
    <Field label="Fish you target, separated by commas" name="species" required defaultValue={b?.target_species?.join(', ')} />
    <label className="block text-sm sm:col-span-2">About the boat and crew<textarea name="description" required minLength={40} maxLength={3000} rows={5} defaultValue={b?.description ?? ''} className={field} /></label>
    <Field label="Meeting point" name="meetingPoint" required maxLength={200} defaultValue={b?.meeting_point ?? ''} />
    <Field label="Deposit, %" name="depositPercent" type="number" min={25} max={40} required defaultValue={b?.deposit_percent ?? 25} hint="25% to 40% of the trip price." />
    <Field label="Shortest notice, hours" name="noticeHours" type="number" min={0} max={168} required defaultValue={b?.notice_hours ?? 24} />
    <label className="flex items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" name="instantBook" defaultChecked={b?.instant_book} className="h-5 w-5 accent-[#23675e]" />Confirm bookings instantly. Otherwise you have 24 hours to accept each request.</label>
    <p className="text-sm text-slate-700 sm:col-span-2"><strong>Cancellation, the same for every boat.</strong> {CANCELLATION_TEXT}</p>
    <div className="sm:col-span-2"><button disabled={busy} className="coastal-button disabled:opacity-50">{b ? 'Save boat' : 'Add boat'}</button></div>
  </form>;
}

function TripForm({ boatId, t, act, busy }: { boatId: string; t?: Trip; act: Act; busy: boolean }) {
  const [price, setPrice] = useState(t ? t.price_fils / 100 : 0);
  const s = price >= 100 ? depositSplit(Math.round(price * 100)) : null;
  return <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={e => { const v = values(e); act({ action: 'trip', boatId, ...(t ? { id: t.id } : {}), name: v.name, hours: Number(v.hours), startTime: v.startTime, priceAed: Number(v.priceAed), guests: Number(v.guests), included: v.included }); }}>
    <Field label="Trip name" name="name" required minLength={3} maxLength={80} defaultValue={t?.name} />
    <Field label="Hours" name="hours" type="number" step="0.5" min={1} max={72} required defaultValue={t?.hours ?? ''} />
    <Field label="Starts" name="startTime" type="time" required defaultValue={t?.start_time.slice(0, 5)} />
    <Field label="Price for the whole boat, AED" name="priceAed" type="number" min={100} max={100000} required value={price || ''} onChange={e => setPrice(Number(e.target.value))} />
    <Field label="Most guests" name="guests" type="number" min={1} max={50} required defaultValue={t?.max_guests ?? ''} />
    <Field label="Included" name="included" maxLength={500} placeholder="Tackle, bait, water" defaultValue={t?.included} />
    {s && <p className="text-sm text-slate-700 sm:col-span-3">At a 25% deposit: the guest pays {aed(s.deposit)} online. UAEAngler keeps {aed(s.commission)}, {aed(s.toOperator)} goes to you 48 hours after the trip, and you collect {aed(s.onTheDay)} on the day.</p>}
    <div className="sm:col-span-3"><button disabled={busy} className="coastal-button secondary disabled:opacity-50">{t ? 'Save trip' : 'Add trip'}</button></div>
  </form>;
}

function BoatCard({ b, docs, act, upload, busy }: { b: Boat; docs: Doc[]; act: Act; upload: (url: string, f: FormData) => Promise<boolean>; busy: boolean }) {
  return <article className={card}>
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-serif text-2xl">{b.name}</h3><span className="text-sm font-medium text-teal-800">{STATUS[b.status]}</span></div>
    <p className="text-sm text-slate-600">{b.location}, {b.emirate}</p>
    {b.review_note && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{b.review_note}</p>}
    <details className="mt-4"><summary className="cursor-pointer font-medium text-teal-800">Boat details</summary><BoatForm b={b} act={act} busy={busy} /></details>
    <details className="mt-3" open={b.status === 'draft' && docs.length < Object.keys(BOAT_DOCUMENTS).length}><summary className="cursor-pointer font-medium text-teal-800">Documents ({(Object.keys(BOAT_DOCUMENTS) as DocKind[]).filter(k => docs.some(d => d.kind === k && d.status !== 'rejected')).length} of {Object.keys(BOAT_DOCUMENTS).length})</summary>{(Object.keys(BOAT_DOCUMENTS) as DocKind[]).map(k => <DocForm key={k} kind={k} docs={docs} boatId={b.id} busy={busy} upload={upload} />)}</details>
    <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">Photos ({b.photo_urls?.length ?? 0})</summary>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{b.photo_urls?.map((u, i) => <div key={u}><img src={u} alt={`${b.name}, photo ${i + 1}`} className="aspect-[4/3] w-full rounded-lg object-cover" /><button type="button" disabled={busy} onClick={() => act({ action: 'photoRemove', id: b.id, url: u })} className="mt-1 text-sm text-red-700 underline">Remove</button></div>)}</div>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); f.set('boatId', b.id); upload('/api/operator/photos', f); e.currentTarget.reset(); }}><label className="text-sm">Your own photo of this boat<input type="file" name="file" required accept="image/jpeg,image/png,image/webp" className="mt-1 block max-w-60 text-sm" /></label><button disabled={busy} className="coastal-button secondary disabled:opacity-50">Upload</button></form>
    </details>
    <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">Trips and prices ({b.trips.length})</summary>
      <ul className="mt-2 divide-y divide-slate-200">{b.trips.map(t => <li key={t.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p><strong>{t.name}</strong> <span className="text-sm text-slate-600">{Number(t.hours)} hours from {t.start_time.slice(0, 5)}, up to {t.max_guests} guests</span></p><p>{aed(t.price_fils)} <button type="button" disabled={busy} onClick={() => act({ action: 'tripRemove', id: t.id, boatId: b.id })} className="ml-3 text-sm text-red-700 underline">Remove</button></p></div><details><summary className="cursor-pointer text-sm text-teal-800">Edit</summary><TripForm boatId={b.id} t={t} act={act} busy={busy} /></details></li>)}</ul>
      <TripForm key={b.trips.length} boatId={b.id} act={act} busy={busy} />
    </details>
    <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">Dates you are not available ({b.blocks.length})</summary>
      <ul className="mt-2">{b.blocks.map(x => <li key={x.id} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm"><span>{day(x.starts_on)}{x.ends_on !== x.starts_on && ` to ${day(x.ends_on)}`}</span><button type="button" disabled={busy} onClick={() => act({ action: 'blockRemove', id: x.id, boatId: b.id })} className="text-red-700 underline">Remove</button></li>)}</ul>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e => { const v = values(e); act({ action: 'block', boatId: b.id, ...v }); }}><label className="text-sm">From<input type="date" name="from" required className={field} /></label><label className="text-sm">To<input type="date" name="to" required className={field} /></label><button disabled={busy} className="coastal-button secondary disabled:opacity-50">Block dates</button></form>
    </details>
    <div className="mt-5 flex flex-wrap gap-3">
      {['draft', 'rejected'].includes(b.status) && <button disabled={busy} onClick={() => act({ action: 'boatStatus', id: b.id, status: 'submitted' })} className="coastal-button disabled:opacity-50">Submit boat</button>}
      {b.status === 'published' && <><Link href={`/charters/${b.slug}`} className="coastal-button secondary">View page</Link><button disabled={busy} onClick={() => act({ action: 'boatStatus', id: b.id, status: 'paused' })} className="coastal-button secondary disabled:opacity-50">Pause</button></>}
      {b.status === 'paused' && <button disabled={busy} onClick={() => act({ action: 'boatStatus', id: b.id, status: 'published' })} className="coastal-button disabled:opacity-50">Go live again</button>}
    </div>
  </article>;
}
