'use client';

import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';

/**
 * Records a visit on mount and displays the total visitor count.
 * Placed at the bottom of the landing page.
 */
const MIN_SHOWN = 1000;

export default function VisitorCounter() {
  const [total, setTotal] = useState<number | null>(null);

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
    <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-600">
      <Eye className="w-3.5 h-3.5" />
      <span>
        <span className="text-teal-800 font-semibold">{total.toLocaleString()}</span> visitors to date
      </span>
    </div>
  );
}
