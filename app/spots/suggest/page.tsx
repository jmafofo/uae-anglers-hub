'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { MapPin, Loader2, CheckCircle2, ChevronLeft, Compass, Car, Camera } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { emirates } from '@/lib/spots';
import { useT } from '@/components/I18nProvider';

type Gate = 'loading' | 'signed-out' | 'ready';

type Prev = {
  id: string;
  name: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  created_at: string;
  slug?: string | null;
};

export default function SuggestSpotPage() {
  const [gate, setGate] = useState<Gate>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [prev, setPrev] = useState<Prev[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const { t, dir } = useT();

  const [name, setName] = useState('');
  const [emirate, setEmirate] = useState<string>(emirates[0]);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [accessType, setAccessType] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [targetSpecies, setTargetSpecies] = useState('');
  const [accessNotes, setAccessNotes] = useState('');
  const [bestTime, setBestTime] = useState('');
  const [parking, setParking] = useState<{ latitude: number; longitude: number } | null>(null);
  const [near, setNear] = useState<{ slug: string; name: string; metres: number } | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setGate('signed-out'); return; }
      setToken(session.access_token);
      setGate('ready');

      const r = await fetch('/api/spots/suggest', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (r.ok) {
        const body = await r.json();
        setPrev(body.contributions ?? []);
      }
    })();
  }, []);

  function useMyLocation(forParking = false) {
    if (!navigator.geolocation) {
      setError(t('suggest.geo_unsupported'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        if (forParking) setParking({ latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) });
        else {
          setLatitude(pos.coords.latitude.toFixed(6));
          setLongitude(pos.coords.longitude.toFixed(6));
        }
        setLocating(false);
      },
      () => {
        setError(t('spots.geo_off'));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function uploadPhoto(file: File | undefined) {
    if (!file || !token) return;
    setUploading(true); setError(null);
    const form = new FormData(); form.append('file', file);
    const r = await fetch('/api/uploads/catch-photo', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
    const body = await r.json().catch(() => ({}));
    setUploading(false);
    if (!r.ok) { setError(body.error ?? t('suggest.failed')); return; }
    setPhotoUrl(body.url);
  }

  async function submit(e: FormEvent, confirmNew = false) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setSubmitted(false);

    const body = {
      name: name.trim(),
      emirate,
      latitude: Number(latitude),
      longitude: Number(longitude),
      access_type: accessType.trim() || null,
      description: description.trim() || null,
      photo_url: photoUrl.trim() || null,
      access_notes: accessNotes.trim() || null,
      best_time: bestTime.trim() || null,
      ...(parking ? { parking_latitude: parking.latitude, parking_longitude: parking.longitude } : {}),
      confirm_new: confirmNew,
      target_species: targetSpecies
        .split(',')
        .map(s => s.trim())
        .filter(Boolean),
    };

    const r = await fetch('/api/spots/suggest', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await r.json();
    setSubmitting(false);

    if (r.status === 409 && payload.near) { setNear(payload.near); return; }
    if (!r.ok) { setError(payload.error ?? t('suggest.failed')); return; }
    setNear(null);
    setSubmitted(true);
    setPrev(p => [payload.contribution, ...p]);
    setName(''); setLatitude(''); setLongitude('');
    setAccessType(''); setDescription(''); setPhotoUrl(''); setTargetSpecies('');
    setAccessNotes(''); setBestTime(''); setParking(null);
  }

  if (gate === 'loading') {
    return (
      <div dir={dir} className="min-h-screen pt-20 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (gate === 'signed-out') {
    return (
      <div dir={dir} className="min-h-screen pt-20 px-4 flex items-center justify-center">
        <div className="text-center max-w-md">
          <MapPin className="w-12 h-12 mx-auto mb-4 text-slate-600" />
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('suggest.signin_title')}</h1>
          <p className="text-slate-600 mb-6">
            {t('suggest.signin_text')}
          </p>
          <Link
            href="/login?next=/spots/suggest"
            className="inline-block bg-[#23675e] hover:bg-[#174e47] text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
          >
            {t('suggest.signin')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/spots" className="inline-flex items-center gap-1 text-slate-600 hover:text-[#15313f] text-sm mb-4">
          <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> {t('suggest.back')}
        </Link>

        <div className="mb-8">
          <div className="flex items-center gap-2 text-teal-800 text-sm font-medium mb-1">
            <MapPin className="w-4 h-4" />
            {t('suggest.eyebrow')}
          </div>
          <h1 className="text-3xl font-serif tracking-tight text-[#15313f] mb-1">{t('suggest.title')}</h1>
          <p className="text-slate-600">
            {t('suggest.intro')}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-5 bg-white border border-slate-200 rounded-2xl p-6">
          <Field label={t('suggest.name')} required>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              required
              maxLength={80}
              placeholder={t('suggest.name_placeholder')}
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label={t('spots.label_emirate')} required>
              <select
                value={emirate}
                onChange={e => setEmirate(e.target.value)}
                className={inputClass}
              >
                {emirates.map(em => <option key={em} value={em}>{em}</option>)}
              </select>
            </Field>
            <Field label={t('suggest.access')}>
              <input
                value={accessType}
                onChange={e => setAccessType(e.target.value)}
                placeholder={t('suggest.access_placeholder')}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label={t('suggest.gps')} required>
            <div dir="ltr" className="flex gap-2">
              <input
                value={latitude}
                onChange={e => setLatitude(e.target.value)}
                required
                type="number"
                step="0.000001"
                min="22" max="27"
                placeholder={t('suggest.latitude')}
                className={inputClass}
              />
              <input
                value={longitude}
                onChange={e => setLongitude(e.target.value)}
                required
                type="number"
                step="0.000001"
                min="51" max="57"
                placeholder={t('suggest.longitude')}
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => useMyLocation()}
              disabled={locating}
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-teal-800 hover:text-teal-800 disabled:opacity-40"
            >
              {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
              {t('suggest.use_location')}
            </button>
          </Field>

          <Field label={t('suggest.description')}>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder={t('suggest.description_placeholder')}
              className={inputClass}
            />
          </Field>

          <Field label={t('guide.how_to_get_there')}>
            <textarea
              value={accessNotes}
              onChange={e => setAccessNotes(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder={t('guide.access_placeholder')}
              className={inputClass}
            />
          </Field>

          <Field label={t('guide.parking_label')}>
            <p className="text-xs text-slate-600 mb-2">{t('guide.parking_help')}</p>
            <button type="button" onClick={() => useMyLocation(true)} disabled={locating} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs text-teal-800 disabled:opacity-40">
              <Car className="w-3.5 h-3.5" />{parking ? t('guide.parking_marked', { lat: parking.latitude.toFixed(5), lon: parking.longitude.toFixed(5) }) : t('guide.parking_mark')}
            </button>
            {parking && <button type="button" onClick={() => setParking(null)} className="ms-3 text-xs text-slate-600 underline">{t('guide.parking_clear')}</button>}
          </Field>

          <Field label={t('spot.best_time')}>
            <input
              value={bestTime}
              onChange={e => setBestTime(e.target.value)}
              maxLength={200}
              placeholder={t('guide.best_time_placeholder')}
              className={inputClass}
            />
          </Field>

          <Field label={t('suggest.species')}>
            <input
              value={targetSpecies}
              onChange={e => setTargetSpecies(e.target.value)}
              placeholder={t('suggest.species_placeholder')}
              className={inputClass}
            />
          </Field>

          <Field label={t('guide.photo_label')}>
            <span className="flex items-center gap-3">
              <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs text-teal-800">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}{t('guide.photo_choose')}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => uploadPhoto(e.target.files?.[0])} />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photoUrl && <img src={photoUrl} alt="" className="h-12 w-16 rounded object-cover" />}
            </span>
          </Field>

          {near && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
              <p>{t('guide.near_known', { name: near.name, m: near.metres })}</p>
              <div className="mt-2 flex flex-wrap gap-3">
                <Link href={`/spots/${near.slug}`} className="underline">{t('guide.near_open', { name: near.name })}</Link>
                <button type="button" onClick={e => submit(e as unknown as FormEvent, true)} className="underline">{t('guide.near_different')}</button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-sm">
              {error}
            </div>
          )}

          {submitted && (
            <div className="p-3 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {t('suggest.submitted')}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#23675e] hover:bg-[#174e47] disabled:opacity-40 text-white py-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {t('suggest.submit')}
          </button>
        </form>

        {prev.length > 0 && (
          <div className="mt-10">
            <h2 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-3">
              {t('suggest.previous')}
            </h2>
            <ul className="space-y-2">
              {prev.map(p => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-white border border-slate-200 text-sm"
                >
                  <div className="min-w-0">
                    <div className="text-[#15313f] font-medium truncate">{p.status === 'approved' && p.slug ? <Link href={`/spots/${p.slug}`} className="underline">{p.name}</Link> : p.name}</div>
                    {p.admin_notes && (
                      <div className="text-xs text-slate-600 italic truncate">
                        {t('suggest.admin_note', { note: p.admin_notes })}
                      </div>
                    )}
                  </div>
                  <StatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

const inputClass =
  'w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#15313f] text-sm placeholder:text-slate-600 focus:outline-none focus:border-teal-700 transition-colors';

function Field({
  label, required, children,
}: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm text-slate-700 mb-1.5">
        {label}{required && <span className="text-teal-800 ms-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

function StatusBadge({ status }: { status: Prev['status'] }) {
  const { t } = useT();
  const cls =
    status === 'approved'
      ? 'bg-teal-500/10 text-teal-800 border-teal-500/30'
      : status === 'rejected'
        ? 'bg-red-500/10 text-red-700 border-red-500/30'
        : 'bg-amber-500/10 text-amber-800 border-amber-500/30';
  return (
    <span className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full border ${cls}`}>
      {t(`suggest.status_${status}`)}
    </span>
  );
}
