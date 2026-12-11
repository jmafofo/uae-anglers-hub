import Form from 'next/form';
import Link from 'next/link';
import { SHOP_CONDITIONS, activeFilterCount, shopHref, shopParams, type BrandOption, type ShopFilters as Filters } from '@/lib/shop';
import { emirates } from '@/lib/spots';
import { getT } from '@/lib/i18n/server';
import { conditionLabel } from '@/lib/i18n/shop';

const legend = 'mb-2 text-sm font-semibold text-slate-900';
const input = 'w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-500 [color-scheme:light]';

export default async function ShopFilters({ filters: f, brands }: { filters: Filters; brands: BrandOption[] }) {
  const { t } = await getT();
  const options = [...brands, ...f.brands.filter(b => !brands.some(o => o.key === b)).map(b => ({ key: b, label: b, count: 0 }))];
  const keep = shopParams({ ...f, conditions: [], brands: [], emirate: '', min: null, max: null });
  return (
    <Form key={shopHref(f)} action="/shop" className="space-y-6">
      {keep.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <fieldset>
        <legend className={legend}>{t('shop.price_aed')}</legend>
        <div className="flex items-center gap-2">
          <input name="min" type="number" min="0" step="any" inputMode="decimal" defaultValue={f.min ?? ''} placeholder={t('shop.min')} aria-label={t('shop.min_aria')} className={input} />
          <span className="text-slate-600">{t('shop.to')}</span>
          <input name="max" type="number" min="0" step="any" inputMode="decimal" defaultValue={f.max ?? ''} placeholder={t('shop.max')} aria-label={t('shop.max_aria')} className={input} />
        </div>
      </fieldset>
      <fieldset>
        <legend className={legend}>{t('shop.condition')}</legend>
        {SHOP_CONDITIONS.map(c => (
          <label key={c.value} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input type="checkbox" name="condition" value={c.value} defaultChecked={f.conditions.includes(c.value)} className="h-4 w-4 accent-teal-800" />{conditionLabel(t, c.value, c.label)}
          </label>
        ))}
      </fieldset>
      {options.length > 0 && <fieldset>
        <legend className={legend}>{t('shop.brand')}</legend>
        <div className="max-h-60 overflow-y-auto">
          {options.map(b => (
            <label key={b.key} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input type="checkbox" name="brand" value={b.key} defaultChecked={f.brands.includes(b.key)} className="h-4 w-4 shrink-0 accent-teal-800" /><span className="min-w-0 break-words">{b.label}</span><span className="ms-auto pe-1 text-xs text-slate-600">{b.count}</span>
            </label>
          ))}
        </div>
      </fieldset>}
      <label className="block">
        <span className={`block ${legend}`}>{t('shop.emirate')}</span>
        <select name="emirate" defaultValue={f.emirate} className={input}>
          <option value="">{t('shop.all_emirates')}</option>
          {emirates.map(e => <option key={e}>{e}</option>)}
        </select>
      </label>
      <button type="submit" className="coastal-button w-full !min-h-11 !py-2.5">{t('shop.apply_filters')}</button>
      {activeFilterCount(f) > 0 && <Link href={shopHref(f, { conditions: [], brands: [], emirate: '', min: null, max: null })} className="block text-center text-sm font-medium text-teal-800 underline underline-offset-4">{t('shop.clear_filters')}</Link>}
    </Form>
  );
}
