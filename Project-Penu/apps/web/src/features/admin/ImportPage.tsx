import { formatRupees, sellingPriceCents, type ExternalProductDTO, type ImportSearchDTO } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Info, Link2, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { catalogApi, importApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { Badge, EmptyState, ErrorState, PageLoader, Pagination, Tabs } from '../../components/ui/Feedback';
import { Field, Input, Select } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatDateTime, formatMoney } from '../../lib/utils';

const MAX_ITEMS = 20;
type Found = Pick<ImportSearchDTO, 'mode' | 'notice' | 'items' | 'hasMore'>;
const keyOf = (p: ExternalProductDTO) => `${p.source}|${p.externalId}`;

export default function ImportPage() {
  const [tab, setTab] = useState<'find' | 'imported'>('find');
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-extrabold">Import products</h1>
        <p className="text-[14px] text-muted">Find items on Pakistani stores, add your markup and sell them on Penu.</p>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'find', label: 'Find products' }, { value: 'imported', label: 'Imported items' }]} />
      {tab === 'find' ? <FindProducts onDone={() => setTab('imported')} /> : <ImportedItems />}
    </div>
  );
}

function FindProducts({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const stores = useQuery({ queryKey: ['import-stores'], queryFn: importApi.stores, staleTime: Infinity });
  const cats = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 300_000 });
  const [store, setStore] = useState('daraz');
  const [q, setQ] = useState('');
  const [link, setLink] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [asked, setAsked] = useState({ store: '', q: '', page: 1 });
  const [chosen, setChosen] = useState<Map<string, ExternalProductDTO>>(new Map());
  const [form, setForm] = useState({ categoryId: '', markup: '20', stock: '20' });

  const show = (next: Found) => { setFound(next); setChosen(new Map()); };
  const search = useMutation({
    mutationFn: (p: { store: string; q: string; page: number }) => importApi.search(p),
    onSuccess: (r, p) => { show(r); setAsked(p); },
  });
  const preview = useMutation({
    mutationFn: importApi.preview,
    onSuccess: (item) => { show({ mode: 'live', notice: null, items: [item], hasMore: false }); if (item.inStock && !item.importedProductId) setChosen(new Map([[keyOf(item), item]])); },
  });
  const save = useMutation({
    mutationFn: importApi.save,
    onSuccess: (r) => {
      ['admin-products', 'imported-products', 'home', 'search', 'feed'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      const skipped = r.skipped.length ? ` ${r.skipped.length} skipped: ${[...new Set(r.skipped.map((s) => s.reason.toLowerCase()))].join(', ')}.` : '';
      toast(`${r.created.length} ${r.created.length === 1 ? 'item is' : 'items are'} now on sale.${skipped}`, r.created.length ? undefined : 'error');
      if (r.created.length) onDone();
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  if (stores.isError) return <ErrorState message={errorMessage(stores.error)} onRetry={() => stores.refetch()} />;
  if (!stores.data) return <PageLoader />;
  const markup = Number(form.markup);
  const markupOk = form.markup !== '' && Number.isInteger(markup) && markup >= 0 && markup <= 500;
  const stock = Number(form.stock);
  const stockOk = Number.isInteger(stock) && stock >= 1 && stock <= 10_000;
  const busy = search.isPending || preview.isPending;
  const problem = search.error ?? preview.error;
  const canChoose = (p: ExternalProductDTO) => p.inStock && !p.importedProductId;
  const selectable = found?.items.filter(canChoose).slice(0, MAX_ITEMS) ?? [];
  const allChosen = selectable.length > 0 && chosen.size === selectable.length;

  const runSearch = (e: FormEvent) => { e.preventDefault(); preview.reset(); if (q.trim()) search.mutate({ store, q: q.trim(), page: 1 }); };
  const runPreview = (e: FormEvent) => { e.preventDefault(); search.reset(); if (link.trim()) preview.mutate(link.trim()); };
  const toggle = (p: ExternalProductDTO) => {
    if (!chosen.has(keyOf(p)) && chosen.size >= MAX_ITEMS) { toast(`Import at most ${MAX_ITEMS} items at a time`, 'error'); return; }
    setChosen((old) => { const next = new Map(old); if (!next.delete(keyOf(p))) next.set(keyOf(p), p); return next; });
  };

  return (
    <div className="space-y-4">
      <div className="card grid gap-5 p-4 lg:grid-cols-2">
        <form onSubmit={runSearch}>
          <h2 className="mb-3 flex items-center gap-2 font-bold"><Search size={16} aria-hidden />Search a store</h2>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Store" className="w-40"><Select value={store} onChange={(e) => setStore(e.target.value)}>{stores.data.items.filter((s) => s.canSearch).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select></Field>
            <Field label="What to look for" className="min-w-[160px] flex-1"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="headphones" maxLength={80} required /></Field>
            <Button type="submit" loading={search.isPending} disabled={busy}>Search</Button>
          </div>
        </form>
        <form onSubmit={runPreview}>
          <h2 className="mb-3 flex items-center gap-2 font-bold"><Link2 size={16} aria-hidden />Or paste a product link</h2>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Product link" className="min-w-[200px] flex-1"><Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.daraz.pk/products/..." inputMode="url" required /></Field>
            <Button type="submit" variant="outline" loading={preview.isPending} disabled={busy}>Get product</Button>
          </div>
          <p className="mt-1.5 text-[12px] text-muted">Works with {stores.data.items.map((s) => s.name).join(', ')}.</p>
        </form>
      </div>

      {problem && <div role="alert" className="flex gap-2 rounded-lg bg-[#fdecec] px-3 py-2 text-[14px] text-danger"><TriangleAlert size={18} className="shrink-0" aria-hidden />{errorMessage(problem)}</div>}
      {busy && <PageLoader />}

      {found && !busy && !problem && (
        <>
          {found.mode === 'sample'
            ? <div role="status" data-testid="import-mode" className="flex gap-2 rounded-lg bg-[#fff8dc] px-3 py-2 text-[14px] text-[#6b4e00]"><Info size={18} className="shrink-0" aria-hidden /><span><b>Sample products.</b> {found.notice}</span></div>
            : <div role="status" data-testid="import-mode" className="flex gap-2 rounded-lg bg-trust-soft px-3 py-2 text-[14px] text-trust"><Info size={18} className="shrink-0" aria-hidden />Read live from the store just now.</div>}
          {found.items.length === 0 ? <EmptyState icon="search" title="Nothing found" text="Try another word or another store." /> : (
            <>
              <div className="card sticky top-16 z-20 flex flex-wrap items-end gap-3 p-4 shadow-sm">
                <Field label="Penu category" className="w-52"><Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">Choose a category</option>
                  {cats.data?.items.map((c) => <optgroup key={c.id} label={c.name}><option value={c.id}>{c.name}</option>{c.children?.map((ch) => <option key={ch.id} value={ch.id}>{ch.name}</option>)}</optgroup>)}
                </Select></Field>
                <Field label="Your markup, %" className="w-28"><Input type="number" min={0} max={500} step={1} value={form.markup} onChange={(e) => setForm({ ...form, markup: e.target.value })} invalid={!markupOk} /></Field>
                <Field label="Stock of each" className="w-28"><Input type="number" min={1} max={10000} step={1} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} invalid={!stockOk} /></Field>
                <Button variant="ghost" disabled={!selectable.length} onClick={() => setChosen(allChosen ? new Map() : new Map(selectable.map((p) => [keyOf(p), p])))}>{allChosen ? 'Clear selection' : 'Select all'}</Button>
                <Button className="ml-auto" loading={save.isPending} disabled={!chosen.size || !form.categoryId || !markupOk || !stockOk}
                  onClick={() => save.mutate({ items: [...chosen.values()], categoryId: Number(form.categoryId), markupPercent: markup, stock })}>
                  Import {chosen.size || ''} {chosen.size === 1 ? 'item' : 'items'}
                </Button>
                <p className="w-full text-[12px] text-muted">{!chosen.size ? 'Choose the items you want to sell.' : !form.categoryId ? 'Now choose a category.' : 'Imported items go on sale right away.'} Prices use Rs {stores.data.pkrPerUsd} = $1.</p>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
                {found.items.map((p) => (
                  <FoundItem key={keyOf(p)} p={p} chosen={chosen.has(keyOf(p))} disabled={!canChoose(p)} onToggle={() => toggle(p)}
                    price={markupOk ? sellingPriceCents(p.pricePkr, markup, stores.data.pkrPerUsd) : null} />
                ))}
              </ul>
              {found.mode === 'live' && asked.q && (asked.page > 1 || found.hasMore) && !preview.data && (
                <div className="flex items-center justify-center gap-3 text-[14px]">
                  <Button size="sm" variant="outline" disabled={asked.page <= 1} onClick={() => search.mutate({ ...asked, page: asked.page - 1 })}>Previous</Button>
                  <span>Page {asked.page}</span>
                  <Button size="sm" variant="outline" disabled={!found.hasMore || asked.page >= 20} onClick={() => search.mutate({ ...asked, page: asked.page + 1 })}>Next</Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function FoundItem({ p, chosen, disabled, price, onToggle }: { p: ExternalProductDTO; chosen: boolean; disabled: boolean; price: number | null; onToggle: () => void }) {
  return (
    <li className={cn('card relative flex flex-col overflow-hidden', chosen && 'border-brand ring-2 ring-brand', disabled && 'opacity-60')} data-testid="found-item">
      <label className={cn('flex flex-1 flex-col', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
        <input type="checkbox" className="absolute left-2 top-2 h-5 w-5 accent-[#f26a1b]" checked={chosen} disabled={disabled} onChange={onToggle} aria-label={`Choose ${p.title}`} />
        <img src={p.images[0]} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full bg-[#f6f6f6] object-cover" />
        <span className="flex flex-1 flex-col gap-1 p-2.5">
          <span className="line-clamp-2 text-[13px] leading-snug">{p.title}</span>
          <span className="mt-auto text-[13px]"><b>{formatRupees(p.pricePkr)}</b> {p.originalPricePkr && p.originalPricePkr > p.pricePkr && <s className="text-muted">{formatRupees(p.originalPricePkr)}</s>}</span>
          {price !== null && <span className="text-[13px] text-brand-deep">Sells here for <b>{formatMoney(price)}</b></span>}
          {(p.sellerName || p.rating) && <span className="truncate text-[12px] text-muted">{[p.sellerName, p.rating && `★ ${p.rating.toFixed(1)}`].filter(Boolean).join(' · ')}</span>}
        </span>
      </label>
      <span className="flex items-center justify-between gap-1 px-2.5 pb-2.5 text-[12px]">
        {p.importedProductId ? <Badge tone="green">Already imported</Badge> : !p.inStock ? <Badge tone="red">Sold out</Badge> : p.isSample ? <Badge tone="yellow">Sample</Badge> : <Badge tone="blue">{p.sourceName}</Badge>}
        {!p.isSample && <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline" aria-label={`Open ${p.title} on ${p.sourceName}`}>Source<ExternalLink size={12} aria-hidden /></a>}
      </span>
    </li>
  );
}

function ImportedItems() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const toast = useToast();
  const res = useQuery({ queryKey: ['imported-products', page], queryFn: () => importApi.products(page) });
  const refresh = useMutation({
    mutationFn: importApi.refresh,
    onSuccess: (p) => { qc.invalidateQueries({ queryKey: ['imported-products'] }); toast(`Checked: ${formatRupees(p.pricePkr)} at ${p.sourceName}, ${formatMoney(p.price)} here`); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  if (res.isError) return <ErrorState message={errorMessage(res.error)} onRetry={() => res.refetch()} />;
  if (!res.data) return <PageLoader />;
  if (!res.data.items.length) return <EmptyState icon="package" title="Nothing imported yet" text="Search a store or paste a product link under Find products." />;
  return (
    <div className="space-y-3">
      <div className="card overflow-x-auto">
        <table className="table-x">
          <thead><tr><th>Product</th><th>Source</th><th>Source price</th><th>Markup</th><th>Our price</th><th>Stock</th><th>Sold</th><th>Last checked</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{res.data.items.map((p) => (
            <tr key={p.productId}>
              <td className="min-w-[220px]"><Link to={`/product/${p.slug}`} className="flex items-center gap-2 hover:underline"><img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" /><span className="line-clamp-2">{p.title}</span></Link></td>
              <td>{p.isSample ? <>{p.sourceName} <Badge tone="yellow">Sample</Badge></> : <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">{p.sourceName}<ExternalLink size={12} aria-hidden /></a>}</td>
              <td className="whitespace-nowrap">{formatRupees(p.pricePkr)}</td><td>{p.markupPercent}%</td><td><b>{formatMoney(p.price)}</b></td><td>{p.stock}</td><td>{p.soldCount}</td>
              <td className="whitespace-nowrap text-muted">{formatDateTime(p.lastCheckedAt)}</td>
              <td className="whitespace-nowrap">
                {!p.isSample && <Button size="sm" variant="outline" loading={refresh.isPending && refresh.variables === p.productId} disabled={refresh.isPending} onClick={() => refresh.mutate(p.productId)}><RefreshCw size={13} aria-hidden />Check price</Button>}{' '}
                <Link to={`/admin/products/${p.productId}/edit`} className="font-semibold text-brand hover:underline">Edit</Link>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={setPage} />
    </div>
  );
}
