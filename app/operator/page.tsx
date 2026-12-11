/* eslint-disable @next/next/no-img-element */
'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/supabase';
import { BOAT_DOCUMENTS, DOCUMENTS, type Doc, depositSplit, type DocKind } from '@/lib/charter-portal';
import { EMIRATES } from '@/lib/emirates';
import { useT } from '@/components/I18nProvider';
import { intlLocale } from '@/lib/i18n/config';
import { rich } from '@/lib/i18n/rich';

type Trip = { id: string; name: string; hours: number; start_time: string; price_fils: number; max_guests: number; included: string };
type Block = { id: string; starts_on: string; ends_on: string };
type Boat = { id: string; slug: string; name: string; location: string; emirate: string; coast: string; description: string | null; meeting_point: string | null; boat_length_ft: number | null; boat_year: number | null; capacity: number | null; target_species: string[] | null; photo_urls: string[] | null; deposit_percent: number; instant_book: boolean; notice_hours: number; status: string; review_note: string | null; trips: Trip[]; blocks: Block[] };
type Data = { payoutsOpen?: boolean; operator: { business_name: string; contact_name: string; phone: string; trade_licence_no: string; status: string; review_note: string | null; payouts_ready?: boolean } | null; documents: Doc[]; boats: Boat[] };
type Act = (body: Record<string, unknown>) => Promise<boolean>;

const field = 'mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2.5 text-slate-900 [color-scheme:light]';
const card = 'mt-6 rounded-2xl border border-slate-200 bg-white p-6';
type T = (key: string, vars?: Record<string, string | number>) => string;
const STATUS = ['draft', 'submitted', 'approved', 'rejected', 'suspended', 'published', 'paused'];
const statusLabel = (t: T, s: string) => (STATUS.includes(s) ? t(`operator.st_${s}`) : s);
const docLabel = (t: T, k: string) => (k in DOCUMENTS ? t(`operator.doc_${k}`) : k);
const aed = (fils: number) => `AED ${(fils / 100).toLocaleString('en-AE', { maximumFractionDigits: 2 })}`;
const day = (d: string, loc: string) => new Date(d).toLocaleDateString(loc, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const values = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block text-sm">{label}<input {...props} className={field} />{hint && <span className="mt-1 block text-slate-600">{hint}</span>}</label>;
}

export default function OperatorPortal() {
  const { t, dir } = useT();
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
      await load(); setNote(d.review ? t('operator.saved_review') : t('operator.saved')); return true;
    } catch (e) { setNote(e instanceof Error && e.message ? e.message : t('operator.failed')); return false; } finally { setBusy(false); }
  };
  const act: Act = async body => send('/api/operator', { headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) }, body: JSON.stringify(body) });
  const upload = async (url: string, form: FormData) => send(url, { headers: await getAuthHeaders(), body: form });

  const openPayouts = async () => {
    setBusy(true); setNote('');
    try { const r = await fetch('/api/operator/payouts', { method: 'POST', headers: await getAuthHeaders() }), d = await r.json(); if (!r.ok) throw new Error(d.error); window.location.assign(d.url); }
    catch (e) { setNote(e instanceof Error && e.message ? e.message : t('operator.try_again')); setBusy(false); }
  };
  const op = data?.operator, editable = !op || ['draft', 'rejected'].includes(op.status);
  return <main dir={dir} className="min-h-screen bg-slate-50 px-5 pb-24 pt-28 text-slate-900"><div className="mx-auto max-w-4xl">
    <p className="coastal-eyebrow">{t('operator.eyebrow')}</p>
    <h1 className="mt-2 font-serif text-4xl text-[#15313f]">{op ? op.business_name : t('operator.register')}</h1>
    {state === 'loading' && <p className="mt-8" role="status">{t('operator.loading')}</p>}
    {state === 'error' && <p className="mt-8" role="alert">{t('operator.unavailable')}</p>}
    {state === 'out' && <div className={card}><p>{t('operator.intro_out')} {t('operator.terms')}</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/signup?next=/operator" className="coastal-button">{t('operator.create_account')}</Link><Link href="/login?next=/operator" className="coastal-button secondary">{t('operator.sign_in')}</Link></div></div>}
    {state === 'ready' && data && <>
      {op?.status === 'approved' && <p className="mt-3"><Link href="/charter-bookings" className="coastal-button secondary">{t('operator.bookings')}</Link></p>}
      {op && <p className="mt-3 font-medium">{statusLabel(t, op.status)}{op.review_note && <span className="block font-normal text-slate-700">{op.review_note}</span>}</p>}
      <section className={card}><h2 className="font-serif text-2xl">{t('operator.s1')}</h2>
        {editable ? <form key={op?.status ?? 'new'} className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={e => { const v = values(e); act({ action: 'profile', ...v }); }}>
          <Field label={t('operator.business_name')} name="businessName" required maxLength={100} defaultValue={op?.business_name} />
          <Field label={t('operator.licence_no')} name="tradeLicenceNo" required maxLength={60} defaultValue={op?.trade_licence_no} />
          <Field label={t('operator.contact')} name="contactName" required maxLength={100} autoComplete="name" defaultValue={op?.contact_name} />
          <Field label={t('operator.mobile')} name="phone" type="tel" required placeholder="+971501234567" autoComplete="tel" hint={t('operator.mobile_hint')} defaultValue={op?.phone} />
          <div className="sm:col-span-2"><button disabled={busy} className="coastal-button disabled:opacity-50">{t('operator.save')}</button></div>
        </form> : <p className="mt-3 text-slate-700">{rich(t('operator.licence_locked', { number: op!.trade_licence_no }), { mail: c => <a className="text-teal-800 underline" href="mailto:info@uaeangler.com">{c}</a> })}</p>}
      </section>
      {op && <section className={card}><h2 className="font-serif text-2xl">{t('operator.s2')}</h2><p className="mt-1 text-sm text-slate-600">{t('operator.s2_hint')}</p>
        <DocForm kind="trade_licence" docs={data.documents} busy={busy} upload={upload} />
      </section>}
      {op && <section><h2 className="mt-10 font-serif text-2xl">{t('operator.s3')}</h2><p className="mt-1 text-sm text-slate-600">{t('operator.s3_hint')}</p>
        {data.boats.map(b => <BoatCard key={b.id} b={b} docs={data.documents.filter(d => d.charter_id === b.id)} act={act} upload={upload} busy={busy} />)}
        <details className={card}><summary className="cursor-pointer font-medium text-teal-800">{t('operator.add_boat')}</summary><BoatForm key={data.boats.length} act={act} busy={busy} /></details>
      </section>}
      {op && editable && <section className={card}><h2 className="font-serif text-2xl">{t('operator.s4')}</h2><p className="mt-1 text-sm text-slate-600">{t('operator.s4_hint')}</p><button disabled={busy} onClick={() => act({ action: 'submit' })} className="coastal-button mt-4 disabled:opacity-50">{t('operator.submit')}</button></section>}
      {op?.status === 'approved' && data.payoutsOpen && <section className={card}><h2 className="font-serif text-2xl">{t('operator.paid_title')}</h2><p className="mt-1 text-slate-700">{op.payouts_ready ? t('operator.payouts_ready') : t('operator.payouts_setup')}</p>
        <p className="mt-2 text-sm text-slate-700">{t('operator.terms')}</p><button disabled={busy} onClick={openPayouts} className="coastal-button secondary mt-4 disabled:opacity-50">{op.payouts_ready ? t('operator.update_stripe') : t('operator.set_up_payouts')}</button></section>}
    </>}
    <p role="status" aria-live="polite" className={note ? 'fixed inset-x-4 bottom-4 z-40 mx-auto max-w-xl rounded-xl bg-[#15313f] p-4 text-center text-white shadow-lg' : 'sr-only'}>{note}</p>
  </div></main>;
}

const DOC_STATUS = { pending: 'operator.doc_pending', approved: 'operator.doc_approved', rejected: 'operator.doc_rejected', replaced: '' };
function DocForm({ kind, docs, boatId, busy, upload }: { kind: DocKind; docs: Doc[]; boatId?: string; busy: boolean; upload: (url: string, f: FormData) => Promise<boolean> }) {
  const { t, locale } = useT(); const loc = intlLocale(locale);
  const mine = docs.filter(d => d.kind === kind);
  return <div className="border-t border-slate-200 py-4 first-of-type:border-0"><p className="font-medium">{docLabel(t, kind)}{!mine.length && <span className="font-normal text-slate-600">{t('operator.needed')}</span>}</p>
    {mine.map(d => <p key={d.id} className="text-sm text-slate-700">{day(d.expires_on, loc)}: {DOC_STATUS[d.status] ? t(DOC_STATUS[d.status]) : ''}{d.note && `. ${d.note}`}</p>)}
    <form className="mt-2 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); f.set('kind', kind); if (boatId) f.set('boatId', boatId); upload('/api/operator/documents', f); e.currentTarget.reset(); }}>
      <label className="text-sm">{t('operator.file')}<input type="file" name="file" required accept="application/pdf,image/jpeg,image/png" className="mt-1 block max-w-60 text-sm" /></label>
      <label className="text-sm">{t('operator.expires')}<input type="date" name="expires" required className={field} /></label>
      <button disabled={busy} className="coastal-button secondary disabled:opacity-50">{mine.length ? t('operator.upload_new') : t('operator.upload')}</button></form></div>;
}

function BoatForm({ b, act, busy }: { b?: Boat; act: Act; busy: boolean }) {
  const { t } = useT();
  return <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={e => { const v = values(e); act({ action: 'boat', ...(b ? { id: b.id } : {}), name: v.name, marina: v.marina, emirate: v.emirate, coast: v.coast, description: v.description, meetingPoint: v.meetingPoint, lengthFt: Number(v.lengthFt), year: Number(v.year), guests: Number(v.guests), species: v.species.split(',').map(s => s.trim()).filter(Boolean), depositPercent: Number(v.depositPercent), instantBook: v.instantBook === 'on', noticeHours: Number(v.noticeHours) }); }}>
    <Field label={t('operator.boat_name')} name="name" required minLength={3} maxLength={80} defaultValue={b?.name} />
    <Field label={t('operator.home_marina')} name="marina" required maxLength={80} defaultValue={b?.location} />
    <label className="block text-sm">{t('operator.emirate')}<select name="emirate" required defaultValue={b?.emirate ?? ''} className={field}><option value="" disabled>{t('operator.choose')}</option>{EMIRATES.map(x => { const n = typeof x === 'string' ? x : (x as { name: string }).name; return <option key={n}>{n}</option>; })}</select></label>
    <label className="block text-sm">{t('operator.coast')}<select name="coast" defaultValue={b?.coast ?? 'Persian Gulf'} className={field}><option value="Persian Gulf">{t('vocab.coast_arabian_gulf')}</option><option value="Gulf of Oman">{t('vocab.coast_gulf_of_oman')}</option></select></label>
    <Field label={t('operator.length')} name="lengthFt" type="number" min={10} max={300} required defaultValue={b?.boat_length_ft ?? ''} />
    <Field label={t('operator.year')} name="year" type="number" min={1960} max={2100} required defaultValue={b?.boat_year ?? ''} />
    <Field label={t('operator.most_guests')} name="guests" type="number" min={1} max={50} required defaultValue={b?.capacity ?? ''} />
    <Field label={t('operator.species')} name="species" required defaultValue={b?.target_species?.join(', ')} />
    <label className="block text-sm sm:col-span-2">{t('operator.about')}<textarea name="description" required minLength={40} maxLength={3000} rows={5} defaultValue={b?.description ?? ''} className={field} /></label>
    <Field label={t('operator.meeting_point')} name="meetingPoint" required maxLength={200} defaultValue={b?.meeting_point ?? ''} />
    <Field label={t('operator.deposit')} name="depositPercent" type="number" min={25} max={40} required defaultValue={b?.deposit_percent ?? 25} hint={t('operator.deposit_hint')} />
    <Field label={t('operator.notice')} name="noticeHours" type="number" min={0} max={168} required defaultValue={b?.notice_hours ?? 24} />
    <label className="flex items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" name="instantBook" defaultChecked={b?.instant_book} className="h-5 w-5 accent-[#23675e]" />{t('operator.instant')}</label>
    <p className="text-sm text-slate-700 sm:col-span-2"><strong>{t('operator.cancellation_title')}</strong> {t('charter.cancellation')}</p>
    <div className="sm:col-span-2"><button disabled={busy} className="coastal-button disabled:opacity-50">{b ? t('operator.save_boat') : t('operator.add_boat_btn')}</button></div>
  </form>;
}

function TripForm({ boatId, t: trip, act, busy }: { boatId: string; t?: Trip; act: Act; busy: boolean }) {
  const { t } = useT();
  const [price, setPrice] = useState(trip ? trip.price_fils / 100 : 0);
  const s = price >= 100 ? depositSplit(Math.round(price * 100)) : null;
  return <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={e => { const v = values(e); act({ action: 'trip', boatId, ...(trip ? { id: trip.id } : {}), name: v.name, hours: Number(v.hours), startTime: v.startTime, priceAed: Number(v.priceAed), guests: Number(v.guests), included: v.included }); }}>
    <Field label={t('operator.trip_name')} name="name" required minLength={3} maxLength={80} defaultValue={trip?.name} />
    <Field label={t('operator.hours')} name="hours" type="number" step="0.5" min={1} max={72} required defaultValue={trip?.hours ?? ''} />
    <Field label={t('operator.starts')} name="startTime" type="time" required defaultValue={trip?.start_time.slice(0, 5)} />
    <Field label={t('operator.price')} name="priceAed" type="number" min={100} max={100000} required value={price || ''} onChange={e => setPrice(Number(e.target.value))} />
    <Field label={t('operator.most_guests')} name="guests" type="number" min={1} max={50} required defaultValue={trip?.max_guests ?? ''} />
    <Field label={t('operator.included')} name="included" maxLength={500} placeholder={t('operator.included_placeholder')} defaultValue={trip?.included} />
    {s && <p className="text-sm text-slate-700 sm:col-span-3">{t('operator.split', { deposit: aed(s.deposit), commission: aed(s.commission), toOperator: aed(s.toOperator), onTheDay: aed(s.onTheDay) })}</p>}
    <div className="sm:col-span-3"><button disabled={busy} className="coastal-button secondary disabled:opacity-50">{trip ? t('operator.save_trip') : t('operator.add_trip')}</button></div>
  </form>;
}

function BoatCard({ b, docs, act, upload, busy }: { b: Boat; docs: Doc[]; act: Act; upload: (url: string, f: FormData) => Promise<boolean>; busy: boolean }) {
  const { t, locale } = useT(); const loc = intlLocale(locale);
  return <article className={card}>
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-serif text-2xl">{b.name}</h3><span className="text-sm font-medium text-teal-800">{statusLabel(t, b.status)}</span></div>
    <p className="text-sm text-slate-600">{b.location}, {b.emirate}</p>
    {b.review_note && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{b.review_note}</p>}
    <details className="mt-4"><summary className="cursor-pointer font-medium text-teal-800">{t('operator.boat_details')}</summary><BoatForm b={b} act={act} busy={busy} /></details>
    <details className="mt-3" open={b.status === 'draft' && docs.length < Object.keys(BOAT_DOCUMENTS).length}><summary className="cursor-pointer font-medium text-teal-800">{t('operator.documents', { done: (Object.keys(BOAT_DOCUMENTS) as DocKind[]).filter(k => docs.some(d => d.kind === k && d.status !== 'rejected')).length, total: Object.keys(BOAT_DOCUMENTS).length })}</summary>{(Object.keys(BOAT_DOCUMENTS) as DocKind[]).map(k => <DocForm key={k} kind={k} docs={docs} boatId={b.id} busy={busy} upload={upload} />)}</details>
    <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">{t('operator.photos', { n: b.photo_urls?.length ?? 0 })}</summary>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{b.photo_urls?.map((u, i) => <div key={u}><img src={u} alt={t('operator.photo_alt', { name: b.name, n: i + 1 })} className="aspect-[4/3] w-full rounded-lg object-cover" /><button type="button" disabled={busy} onClick={() => act({ action: 'photoRemove', id: b.id, url: u })} className="mt-1 text-sm text-red-700 underline">{t('operator.remove')}</button></div>)}</div>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); f.set('boatId', b.id); upload('/api/operator/photos', f); e.currentTarget.reset(); }}><label className="text-sm">{t('operator.own_photo')}<input type="file" name="file" required accept="image/jpeg,image/png,image/webp" className="mt-1 block max-w-60 text-sm" /></label><button disabled={busy} className="coastal-button secondary disabled:opacity-50">{t('operator.upload')}</button></form>
    </details>
    <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">{t('operator.trips', { n: b.trips.length })}</summary>
      <ul className="mt-2 divide-y divide-slate-200">{b.trips.map(trip => <li key={trip.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p><strong>{trip.name}</strong> <span className="text-sm text-slate-600">{t('operator.trip_line', { hours: Number(trip.hours), time: trip.start_time.slice(0, 5), guests: trip.max_guests })}</span></p><p>{aed(trip.price_fils)} <button type="button" disabled={busy} onClick={() => act({ action: 'tripRemove', id: trip.id, boatId: b.id })} className="ms-3 text-sm text-red-700 underline">{t('operator.remove')}</button></p></div><details><summary className="cursor-pointer text-sm text-teal-800">{t('operator.edit')}</summary><TripForm boatId={b.id} t={trip} act={act} busy={busy} /></details></li>)}</ul>
      <TripForm key={b.trips.length} boatId={b.id} act={act} busy={busy} />
    </details>
    <details className="mt-3"><summary className="cursor-pointer font-medium text-teal-800">{t('operator.blocks', { n: b.blocks.length })}</summary>
      <ul className="mt-2">{b.blocks.map(x => <li key={x.id} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm"><span>{x.ends_on !== x.starts_on ? t('operator.range', { from: day(x.starts_on, loc), to: day(x.ends_on, loc) }) : day(x.starts_on, loc)}</span><button type="button" disabled={busy} onClick={() => act({ action: 'blockRemove', id: x.id, boatId: b.id })} className="text-red-700 underline">{t('operator.remove')}</button></li>)}</ul>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e => { const v = values(e); act({ action: 'block', boatId: b.id, ...v }); }}><label className="text-sm">{t('operator.from')}<input type="date" name="from" required className={field} /></label><label className="text-sm">{t('operator.to')}<input type="date" name="to" required className={field} /></label><button disabled={busy} className="coastal-button secondary disabled:opacity-50">{t('operator.block')}</button></form>
    </details>
    <div className="mt-5 flex flex-wrap gap-3">
      {['draft', 'rejected'].includes(b.status) && <button disabled={busy} onClick={() => act({ action: 'boatStatus', id: b.id, status: 'submitted' })} className="coastal-button disabled:opacity-50">{t('operator.submit_boat')}</button>}
      {b.status === 'published' && <><Link href={`/charters/${b.slug}`} className="coastal-button secondary">{t('operator.view_page')}</Link><button disabled={busy} onClick={() => act({ action: 'boatStatus', id: b.id, status: 'paused' })} className="coastal-button secondary disabled:opacity-50">{t('operator.pause')}</button></>}
      {b.status === 'paused' && <button disabled={busy} onClick={() => act({ action: 'boatStatus', id: b.id, status: 'published' })} className="coastal-button disabled:opacity-50">{t('operator.go_live')}</button>}
    </div>
  </article>;
}
