'use client';
import { useT } from '@/components/I18nProvider';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, MapPin, X, Check, Crop, Camera } from 'lucide-react';
import PhotoCropModal from '@/components/PhotoCropModal';
import { getSupabase } from '@/lib/supabase';
import { emirates } from '@/lib/spots';
import { fishSpecies } from '@/lib/species';
import { resolveSpeciesName } from '@/lib/discovery';

const COMMON_SPECIES = [
  'Hammour (Grouper)', 'Kingfish', 'Barracuda', 'Queenfish', 'Trevally',
  'Snapper', 'Sea Bream', 'Cobia', 'Dorado', 'Sailfish',
  'Yellowfin Tuna', 'Amberjack', 'Tilapia', 'Catfish', 'Other',
];

const COMMON_BAITS = [
  'Live bait', 'Dead bait', 'Squid', 'Shrimp', 'Sardine',
  'Lure', 'Jig', 'Popper', 'Soft plastic', 'Other',
];

const BAIT_KEYS: Record<string, string> = {
  'Live bait': 'logcatch.b_live', 'Dead bait': 'logcatch.b_dead', Squid: 'logcatch.b_squid', Shrimp: 'logcatch.b_shrimp', Sardine: 'logcatch.b_sardine',
  Lure: 'logcatch.b_lure', Jig: 'logcatch.b_jig', Popper: 'logcatch.b_popper', 'Soft plastic': 'logcatch.b_soft', Other: 'logcatch.b_other',
};

export default function LogCatchPage() {
  const { t, dir } = useT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [cropIndex, setCropIndex] = useState<number | null>(null);

  const [form, setForm] = useState({
    species: '',
    scientific_name: '',
    weight_kg: '',
    length_cm: '',
    bait: '',
    technique: '',
    location_name: '',
    emirate: '',
    notes: '',
    is_public: true,
    caught_at: new Date().toISOString().slice(0, 16),
  });

  // Only resolve exact, unambiguous names or aliases from the shared catalogue.
  const suggestedScientificName = useMemo(() =>
    resolveSpeciesName(fishSpecies, form.species)?.scientificName ?? '', [form.species]);

  useEffect(() => {
    getSupabase().auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login');
      else setAuthed(true);
    });
  }, [router]);

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const remainingSlots = 5 - photoFiles.length;
    const toAdd = files.slice(0, remainingSlots);
    if (toAdd.length < files.length) {
      setPhotoError(t('logcatch.max_photos'));
    } else {
      setPhotoError(null);
    }
    const newPreviews = toAdd.map((f) => URL.createObjectURL(f));
    setPhotoFiles((prev) => [...prev, ...toAdd]);
    setPreviews((prev) => [...prev, ...newPreviews]);
  }

  function removePhoto(index: number) {
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => {
      const removed = prev[index];
      if (removed) URL.revokeObjectURL(removed);
      return prev.filter((_, i) => i !== index);
    });
    setPhotoError(null);
  }

  function handleCropSave(croppedFile: File) {
    if (cropIndex == null) return;
    setPhotoFiles((prev) => {
      const next = [...prev];
      next[cropIndex] = croppedFile;
      return next;
    });
    setPreviews((prev) => {
      const next = [...prev];
      const old = next[cropIndex];
      if (old) URL.revokeObjectURL(old);
      next[cropIndex] = URL.createObjectURL(croppedFile);
      return next;
    });
    setCropIndex(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.species) return;
    if (photoFiles.length === 0) {
      setPhotoError(t('logcatch.photo_required'));
      return;
    }
    setPhotoError(null);
    setLoading(true);

    const sb = getSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { router.push('/login'); return; }
    const { data: { session } } = await sb.auth.getSession();

    // Photos go through the server, which removes location and camera details
    // (the catch keeps its own coordinates, which are never shown publicly).
    const photoUrls: string[] = [];
    for (const file of photoFiles) {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/uploads/catch-photo', {
        method: 'POST', body,
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      }).catch(() => null);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      if (data?.url) photoUrls.push(data.url);
    }
    if (photoUrls.length === 0) {
      setPhotoError(t('logcatch.photo_upload_failed'));
      setLoading(false);
      return;
    }

    const photo_url = photoUrls[0] ?? null;

    const { error } = await sb.from('catches').insert({
      user_id: user.id,
      species: form.species,
      scientific_name: form.scientific_name || suggestedScientificName || null,
      weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
      length_cm: form.length_cm ? parseFloat(form.length_cm) : null,
      bait: form.bait || null,
      technique: form.technique || null,
      location_name: form.location_name || null,
      emirate: form.emirate || null,
      notes: form.notes || null,
      is_public: form.is_public,
      caught_at: new Date(form.caught_at).toISOString(),
      photo_url,
      photo_urls: photoUrls.length > 0 ? photoUrls : null,
    });

    setLoading(false);
    if (error) { setPhotoError(t('ads.err_generic')); return; }
    setSuccess(true);
  }

  if (!authed) return null;

  if (success) {
    return (
      <div dir={dir} className="min-h-screen pt-20 flex items-center justify-center px-4">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mx-auto mb-5">
            <Check className="w-8 h-8 text-teal-800" />
          </div>
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f] mb-2">{t('logcatch.logged')}</h1>
          <p className="text-slate-600 mb-6">{t('logcatch.saved')}</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => { setSuccess(false); setPreviews([]); setPhotoFiles([]); setPhotoError(null); setForm({ ...form, species: '', weight_kg: '', length_cm: '', bait: '', notes: '' }); }}
              className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:text-[#15313f] text-sm"
            >
              {t('logcatch.another')}
            </button>
            <button onClick={() => router.push('/dashboard')} className="px-5 py-2.5 rounded-lg bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold">
              {t('logcatch.view_dashboard')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen pt-20 px-4 pb-16">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center gap-2 mb-8">
          <Camera className="w-5 h-5 text-teal-800" />
          <h1 className="text-2xl font-serif tracking-tight text-[#15313f]">{t('catches.log_a')}</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Photo upload */}
          <div>
            <label className="block text-sm text-slate-700 mb-2">
              {t('logcatch.photos')} <span className="text-teal-800">*</span>{' '}
              <span className="text-slate-600 text-xs">{t('logcatch.photos_count', { n: photoFiles.length })}</span>
            </label>
            {photoError && (
              <p className="text-xs text-red-700 mb-2">{photoError}</p>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoChange}
              className="hidden"
            />
            {previews.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 mb-2">
                {previews.map((src, i) => (
                  <div key={src} className="relative aspect-square rounded-xl overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={t('logcatch.preview', { n: i + 1 })} className="w-full h-full object-cover" />
                    <div className="absolute top-1.5 end-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCropIndex(i)}
                        className="w-6 h-6 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-teal-800"
                        title={t('logcatch.crop')}
                      >
                        <Crop className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        className="w-6 h-6 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-black/80"
                        title={t('logcatch.remove')}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {photoFiles.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="aspect-square rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500/50 flex flex-col items-center justify-center gap-1 text-slate-600 hover:text-teal-800 transition-colors"
                  >
                    <Upload className="w-5 h-5" />
                    <span className="text-xs">{t('msg.add')}</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full h-32 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500/50 flex flex-col items-center justify-center gap-2 text-slate-600 hover:text-teal-800 transition-colors"
              >
                <Upload className="w-6 h-6" />
                <span className="text-sm">{t('logcatch.tap_upload')}</span>
                <span className="text-xs text-slate-600">{t('logcatch.one_required')}</span>
              </button>
            )}
          </div>

          {/* Species */}
          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.species')}</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {COMMON_SPECIES.slice(0, 8).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setForm({ ...form, species: s })}
                  className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                    form.species === s
                      ? 'bg-[#23675e] border-teal-700 text-white'
                      : 'border-slate-300 text-slate-600 hover:border-teal-500/40'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={form.species}
              onChange={(e) => setForm({ ...form, species: e.target.value })}
              list="catch-species"
              placeholder={t('logcatch.species_ph')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
            />
            <datalist id="catch-species">
              {fishSpecies.flatMap(species => [species.name, species.localName, species.scientificName, ...(species.aliases ?? [])].filter(Boolean).map(name =>
                <option key={`${species.slug}:${name}`} value={name}>{species.name} — {species.localName}</option>
              ))}
            </datalist>
            {/* Scientific name suggestion */}
            {suggestedScientificName && !form.scientific_name && (
              <p className="mt-1.5 text-xs text-slate-600">
                {t('logcatch.scientific')}{' '}
                <button
                  type="button"
                  onClick={() => setForm({ ...form, scientific_name: suggestedScientificName })}
                  className="italic text-teal-800 hover:text-teal-800 transition-colors"
                >
                  {suggestedScientificName}
                </button>
                {' '}{t('logcatch.tap_use')}
              </p>
            )}
            {form.scientific_name && (
              <div className="mt-1.5 flex items-center gap-2">
                <p className="text-xs text-slate-600 italic">{form.scientific_name}</p>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, scientific_name: '' })}
                  className="text-xs text-slate-600 hover:text-slate-600"
                >
                  ×
                </button>
              </div>
            )}
          </div>

          {/* Weight & Length */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.weight')}</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={form.weight_kg}
                onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
                placeholder={t('logcatch.weight_ph')}
                className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.length')}</label>
              <input
                type="number"
                step="1"
                min="0"
                value={form.length_cm}
                onChange={(e) => setForm({ ...form, length_cm: e.target.value })}
                placeholder={t('logcatch.length_ph')}
                className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
              />
            </div>
          </div>

          {/* Bait */}
          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.bait')}</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {COMMON_BAITS.slice(0, 6).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setForm({ ...form, bait: b })}
                  className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                    form.bait === b
                      ? 'bg-[#23675e] border-teal-700 text-white'
                      : 'border-slate-300 text-slate-600 hover:border-teal-500/40'
                  }`}
                >
                  {t(BAIT_KEYS[b] ?? b)}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={form.bait}
              onChange={(e) => setForm({ ...form, bait: e.target.value })}
              placeholder={t('logcatch.bait_ph')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
            />
          </div>

          {/* Location */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">
                <MapPin className="w-3.5 h-3.5 inline me-1" />
                {t('logcatch.location')}
              </label>
              <input
                type="text"
                value={form.location_name}
                onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                placeholder={t('logcatch.location_ph')}
                className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.emirate')}</label>
              <select
                value={form.emirate}
                onChange={(e) => setForm({ ...form, emirate: e.target.value })}
                className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] outline-none text-sm"
              >
                <option value="">{t('logcatch.select')}</option>
                {emirates.map((em) => (
                  <option key={em} value={em}>{em}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Date */}
          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.when')}</label>
            <input
              type="datetime-local"
              value={form.caught_at}
              onChange={(e) => setForm({ ...form, caught_at: e.target.value })}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] outline-none text-sm"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm text-slate-700 mb-1.5">{t('logcatch.notes')}</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={3}
              placeholder={t('logcatch.notes_ph')}
              className="w-full bg-white border border-slate-300 focus:border-teal-700 rounded-lg px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm resize-none"
            />
          </div>

          {/* Visibility toggle */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-white border border-slate-200">
            <div>
              <p className="text-sm font-medium text-[#15313f]">{t('logcatch.public')}</p>
              <p className="text-xs text-slate-600 mt-0.5">{t('logcatch.public_hint')}</p>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, is_public: !form.is_public })}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                form.is_public ? 'bg-[#23675e]' : 'bg-slate-400'
              }`}
            >
              <span
                className={`absolute left-0 top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                  form.is_public ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0.5 rtl:-translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || !form.species || photoFiles.length === 0}
            className="w-full py-4 rounded-xl bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-base transition-colors"
          >
            {loading ? t('community.saving') : t('logcatch.submit')}
          </button>
        </form>
      </div>

      {cropIndex !== null && previews[cropIndex] && (
        <PhotoCropModal
          src={previews[cropIndex]}
          fileName={photoFiles[cropIndex]?.name ?? 'photo.jpg'}
          onClose={() => setCropIndex(null)}
          onSave={handleCropSave}
        />
      )}
    </div>
  );
}
