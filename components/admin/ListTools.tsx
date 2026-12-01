'use client';
import { useMemo, useState } from 'react';

export const control = 'min-h-11 rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-900 placeholder-slate-500 [color-scheme:light]';
type Options<T> = { text: (x: T) => string; sorts: Record<string, (a: T, b: T) => number>; filters?: Record<string, Record<string, (x: T) => boolean>>; noun?: string };
/** Search, filters and sorting for an admin list. The first sort is the starting order. */
export function useListTools<T>(items: T[], o: Options<T>) {
  const names = Object.keys(o.sorts);
  const [q, setQ] = useState(''), [sort, setSort] = useState(names[0]), [picked, setPicked] = useState<Record<string, string>>({});
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(x => { const t = o.text(x).toLowerCase(); return words.every(w => t.includes(w)) && Object.entries(o.filters ?? {}).every(([f, opts]) => !picked[f] || opts[picked[f]](x)); }).sort(o.sorts[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options are fixed for each page
  }, [items, q, sort, picked]);
  const changed = q || Object.values(picked).some(Boolean);
  const tools = <div className="my-4 flex flex-wrap items-center gap-3">
    <input type="search" aria-label="Search" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} className={control} />
    {Object.entries(o.filters ?? {}).map(([f, opts]) => <select key={f} aria-label={f} value={picked[f] ?? ''} onChange={e => setPicked(p => ({ ...p, [f]: e.target.value }))} className={control}><option value="">{f}: all</option>{Object.keys(opts).map(k => <option key={k}>{k}</option>)}</select>)}
    <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)} className={control}>{names.map(n => <option key={n}>{n}</option>)}</select>
    {changed && <button type="button" onClick={() => { setQ(''); setPicked({}); }} className="text-sm font-medium text-teal-800 underline">Clear</button>}
    <span role="status" className="text-sm text-slate-600">{list.length === items.length ? `${items.length} ${o.noun ?? 'items'}` : `${list.length} of ${items.length} ${o.noun ?? 'items'}`}</span>
  </div>;
  return { list, tools };
}
export const by = <T,>(f: (x: T) => string | number | null | undefined, desc = false) => (a: T, b: T) => {
  const x = f(a) ?? '', y = f(b) ?? '';
  const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { sensitivity: 'base' });
  return desc ? -c : c;
};
