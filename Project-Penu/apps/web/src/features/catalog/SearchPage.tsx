import { Glyph } from '../../components/ui/Glyph';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Pagination, Stars } from '../../components/ui/Feedback';
import { Checkbox } from '../../components/ui/Form';
import { cn, errorMessage } from '../../lib/utils';
import { ProductGrid, ProductGridSkeleton } from './ProductCard';
import { FollowButton } from './FollowButton';
import { GuestCouponBanner } from '../../components/layout/Promos';

const SORTS = [
  { value: 'relevance', label: 'Recommended' }, { value: 'best_selling', label: 'Best-selling' }, { value: 'top_rated', label: 'Top rated' },
  { value: 'newest', label: 'New arrivals' }, { value: 'price_asc', label: 'Price low to high' }, { value: 'price_desc', label: 'Price high to low' },
];
const PRICE_BANDS = [[0, 500], [500, 1000], [1000, 2000], [2000, 5000], [5000, undefined]] as const;

/** Search results, category listing and store front share one page: URL query string is the single source of filter state. */
export default function SearchPage({ mode = 'search' }: { mode?: 'search' | 'category' | 'store' }) {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const get = (k: string) => params.get(k) ?? undefined;
  const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);
  const filters = {
    q: get('q'), category: mode === 'category' ? slug : get('category'), seller: mode === 'store' ? slug : undefined,
    minPrice: num('minPrice'), maxPrice: num('maxPrice'), minRating: num('minRating'), freeShipping: params.get('freeShipping') === 'true' || undefined,
    onSale: params.get('onSale') === 'true' || undefined, sort: get('sort') ?? 'relevance', page: num('page') ?? 1, pageSize: 30,
  };
  const set = (patch: Record<string, string | number | boolean | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === undefined || v === false || v === '' ? next.delete(k) : next.set(k, String(v))));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const res = useQuery({ queryKey: ['search', filters], queryFn: () => catalogApi.search(filters), placeholderData: (prev) => prev });
  const cats = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 300_000 });
  const store = useQuery({ queryKey: ['store', slug], queryFn: () => catalogApi.store(slug!), enabled: mode === 'store' });

  const heading = mode === 'store' ? store.data?.storeName : mode === 'category' ? res.data?.appliedCategory?.name : filters.q ? `Results for “${filters.q}”` : 'All products';
  const activeCat = cats.data?.items.find((c) => c.slug === filters.category || c.children?.some((ch) => ch.slug === filters.category));

  const sidebar = (
    <aside className="space-y-6 text-[14px]">
      {mode !== 'category' && (
        <div>
          <div className="mb-2 font-bold">Category</div>
          <div className="space-y-1">
            <button className={cn('block', !filters.category && 'font-bold text-brand')} onClick={() => set({ category: undefined })}>All categories</button>
            {cats.data?.items.map((c) => <button key={c.id} className={cn('block text-left hover:underline', filters.category === c.slug && 'font-bold text-brand')} onClick={() => set({ category: c.slug })}><Glyph name={c.icon} /> {c.name}</button>)}
          </div>
        </div>
      )}
      {mode === 'category' && activeCat?.children && activeCat.children.length > 0 && (
        <div>
          <div className="mb-2 font-bold">Subcategories</div>
          <Link to={`/category/${activeCat.slug}`} className={cn('block', filters.category === activeCat.slug && 'font-bold text-brand')}>All {activeCat.name}</Link>
          {activeCat.children.map((c) => <Link key={c.id} to={`/category/${c.slug}`} className={cn('block hover:underline', filters.category === c.slug && 'font-bold text-brand')}>{c.name}</Link>)}
        </div>
      )}
      <div>
        <div className="mb-2 font-bold">Price</div>
        <div className="flex flex-wrap gap-2">
          {PRICE_BANDS.map(([a, b]) => {
            const on = filters.minPrice === a && filters.maxPrice === b;
            return <button key={a} onClick={() => set(on ? { minPrice: undefined, maxPrice: undefined } : { minPrice: a, maxPrice: b })}
              className={cn('rounded-full border px-3 py-1 text-[13px]', on ? 'border-ink bg-ink text-white' : 'border-[#d9d9d9] hover:border-ink')}>
              {b ? `$${a / 100}–$${b / 100}` : `$${a / 100}+`}
            </button>;
          })}
        </div>
      </div>
      <div>
        <div className="mb-2 font-bold">Customer rating</div>
        {[4.5, 4, 3].map((r) => (
          <button key={r} onClick={() => set({ minRating: filters.minRating === r ? undefined : r })} className={cn('flex items-center gap-2 py-1', filters.minRating === r && 'font-bold text-brand')}>
            <Stars value={r} size={13} /> & up
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <Checkbox checked={!!filters.freeShipping} onChange={(v) => set({ freeShipping: v })} label="Free shipping" />
        <Checkbox checked={!!filters.onSale} onChange={(v) => set({ onSale: v })} label="On sale / Lightning deals" />
      </div>
    </aside>
  );

  return (
    <div className="container-x py-5">
      {mode !== 'store' && <div className="mb-4"><GuestCouponBanner /></div>}
      {mode === 'store' && store.data && (
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-r from-[#fff3e8] to-white p-5">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-brand text-[28px] font-black text-white">{store.data.storeName[0]}</span>
          <div>
            <h1 className="text-[22px] font-extrabold">{store.data.storeName}</h1>
            <p className="text-muted">{store.data.description}</p>
            <div className="mt-1 flex gap-4 text-[13px]"><span>★ {store.data.rating.toFixed(1)}</span><span>{store.data.followers.toLocaleString()} followers</span><span>{store.data.productCount} items</span></div>
          </div>
          <FollowButton store={store.data} className="ml-auto" />
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-extrabold">{heading ?? ' '} {res.data && <span className="text-[14px] font-normal text-muted">({res.data.total.toLocaleString()} items)</span>}</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setShowFilters(true)}><SlidersHorizontal size={14} />Filters</Button>
          <select aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value })} className="input h-9 w-auto rounded-full">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>
      <div className="flex gap-8">
        <div className="hidden w-56 shrink-0 lg:block">{sidebar}</div>
        {showFilters && (
          <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setShowFilters(false)}>
            <div className="h-full w-80 overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex justify-between"><span className="text-[16px] font-bold">Filters</span><button onClick={() => setShowFilters(false)} aria-label="Close filters"><X /></button></div>
              {sidebar}
            </div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          {res.isError ? <ErrorState message={errorMessage(res.error)} onRetry={() => res.refetch()} />
            : !res.data ? <ProductGridSkeleton count={15} />
            : res.data.items.length === 0 ? <EmptyState icon="search" title="No matching items" text="Try a different search term or remove some filters." action={<Button variant="outline" onClick={() => setParams(filters.q ? { q: filters.q } : {})}>Clear filters</Button>} />
            : <>
                <ProductGrid items={res.data.items} className="lg:grid-cols-4 xl:grid-cols-5" />
                <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={(p) => { set({ page: p }); window.scrollTo({ top: 0 }); }} />
              </>}
        </div>
      </div>
    </div>
  );
}
