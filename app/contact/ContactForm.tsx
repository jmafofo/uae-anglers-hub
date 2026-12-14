'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useT } from '@/components/I18nProvider';

/** Values stay English (they go into the email); labels are translated. */
const subjects = [
  { value: 'General enquiry', key: 'contact.subject_general', topic: 'general' },
  { value: 'Support', key: 'contact.subject_support', topic: 'support' },
  { value: 'Partnership / advertising', key: 'contact.subject_partners', topic: 'partners' },
  { value: 'Press / media', key: 'contact.subject_press', topic: 'press' },
  { value: 'Other', key: 'contact.subject_other', topic: 'other' },
];

/** `topic` (from /contact?topic=partners and similar) picks the subject in advance. */
export default function ContactForm({ topic }: { topic?: string }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const { t } = useT();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('sending');
    setError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: formData.get('name'),
        email: formData.get('email'),
        subject: formData.get('subject'),
        message: formData.get('message'),
        website: formData.get('website'),
      }),
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      setStatus('error');
      setError(json.code === 'too_many' ? t('contact.err_too_many')
        : json.code === 'send_failed' || typeof json.error !== 'string' ? t('contact.err_send') : json.error);
      return;
    }

    form.reset();
    setStatus('sent');
    } catch {
      setStatus('error');
      setError(t('contact.err_connection'));
    }
  }

  return (
    <form
      className="relative bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      onSubmit={handleSubmit}
    >
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1">
          {t('contact.name')}
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          minLength={2}
          className="w-full rounded-lg bg-white border border-slate-200 px-4 py-2.5 text-[#15313f] placeholder-slate-500 focus:border-teal-700 focus:ring-1 focus:ring-teal-700 outline-none transition-colors"
          placeholder={t('contact.name_placeholder')}
        />
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
          {t('contact.email')}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className="w-full rounded-lg bg-white border border-slate-200 px-4 py-2.5 text-[#15313f] placeholder-slate-500 focus:border-teal-700 focus:ring-1 focus:ring-teal-700 outline-none transition-colors"
          placeholder="you@example.com"
          dir="ltr"
        />
      </div>
      <div>
        <label htmlFor="subject" className="block text-sm font-medium text-slate-700 mb-1">
          {t('contact.subject')}
        </label>
        <select
          id="subject"
          name="subject"
          required
          defaultValue={subjects.find(x => x.topic === topic)?.value ?? ''}
          className="w-full rounded-lg bg-white border border-slate-200 px-4 py-2.5 text-[#15313f] focus:border-teal-700 focus:ring-1 focus:ring-teal-700 outline-none transition-colors"
        >
          <option value="" className="bg-white">
            {t('contact.subject_pick')}
          </option>
          {subjects.map((subject) => (
            <option key={subject.value} value={subject.value} className="bg-white">
              {t(subject.key)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="message" className="block text-sm font-medium text-slate-700 mb-1">
          {t('contact.message')}
        </label>
        <textarea
          id="message"
          name="message"
          rows={5}
          required
          minLength={20}
          className="w-full rounded-lg bg-white border border-slate-200 px-4 py-2.5 text-[#15313f] placeholder-slate-500 focus:border-teal-700 focus:ring-1 focus:ring-teal-700 outline-none transition-colors resize-y"
          placeholder={t('contact.message_placeholder')}
        />
      </div>
      {/* Hidden from people; bots that fill it in are ignored. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
      <button
        type="submit"
        disabled={status === 'sending'}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold px-6 py-2.5 transition-colors"
      >
        {status === 'sending' && <Loader2 className="w-4 h-4 animate-spin" />}
        {t('contact.send')}
      </button>
      {status === 'sent' && (
        <p className="inline-flex items-center gap-2 text-teal-800 text-sm">
          <CheckCircle2 className="w-4 h-4" />
          {t('contact.sent')}
        </p>
      )}
      {status === 'error' && (
        <p className="text-red-700 text-sm">{error}</p>
      )}
    </form>
  );
}
