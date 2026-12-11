'use client';

import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { useT } from '@/components/I18nProvider';

/**
 * Records a visit on mount and displays the total visitor count.
 * Placed at the bottom of the landing page.
 */
const MIN_SHOWN = 1000;

export default function VisitorCounter() {
  const [total, setTotal] = useState<number | null>(null);
  const { t, dir } = useT();

  useEffect(() => {
    // Record visit and get updated count
    fetch('/api/visit', { method: 'POST' })
      .then((res) => res.json())
      .then((data) => setTotal(data.totalVisitors ?? 0))
      .catch(() => {
        // Fallback: just GET the count without recording
        fetch('/api/visit')
          .then((res) => res.json())
          .then((data) => setTotal(data.totalVisitors ?? 0))
          .catch(() => setTotal(0));
      });
  }, []);

  // The count is shown only once it is large enough to reassure visitors;
  // the visit is still recorded either way.
  if (total === null || total < MIN_SHOWN) return null;
  return (
    <div dir={dir} className="flex items-center justify-center gap-2 py-4 text-xs text-slate-600">
      <Eye className="w-3.5 h-3.5" />
      {/* Keep the number highlighted wherever the language puts it in the sentence. */}
      <span>{t('visitors.to_date', { n: '\u0000' }).split('\u0000').map((part, i) => i === 0 ? part : <span key={i}><span className="text-teal-800 font-semibold">{total.toLocaleString('en-US')}</span>{part}</span>)}</span>
    </div>
  );
}
