import { Glyph } from '../../components/ui/Glyph';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { sellerApi, type SellerProductRow } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { SalesChart, StatCard } from '../../components/ui/Charts';
import { EmptyState, PageLoader, Pagination, StatusBadge, Tabs } from '../../components/ui/Feedback';
import { Field, Input, Modal, Textarea } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { centsToDollars, dollarsToCents, errorMessage, formatDate, formatMoney } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';

export function SellerApplyPage() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ storeName: '', description: '' });
  const m = useMutation({ mutationFn: sellerApi.apply, onSuccess: async () => { await refresh(); toast('Application submitted for review'); }, onError: (e) => toast(errorMessage(e), 'error') });
  if (!user) return <Navigate to="/login?next=/seller/apply" replace />;
  if (user.seller?.status === 'ACTIVE') return <Navigate to="/seller" replace />;
  const s = user.seller;
  return (
    <div className="container-x max-w-2xl py-8">
      <div className="rounded-2xl bg-gradient-to-r from-brand to-brand-deep p-6 text-white"><h1 className="text-[26px] font-black">Sell on Penu</h1><p className="opacity-90">Reach millions of value-focused shoppers. Zero listing fees in this demo marketplace.</p></div>
      {s && s.status === 'PENDING' ? (
        <div className="card mt-5 p-5 text-center"><div className="text-4xl text-brand"><Glyph name="clock" /></div><h2 className="mt-2 text-[18px] font-bold">Application under review</h2><p className="text-muted">“{s.storeName}” was submitted on {formatDate(s.createdAt)}. An administrator will approve it soon (sign in as admin@temo.test to approve in the demo).</p></div>
      ) : (
        <form className="card mt-5 space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); m.mutate(f); }}>
          {s?.status === 'REJECTED' && <p className="rounded-lg bg-[#fdecec] p-3 text-[13px] text-danger">Your previous application was not approved. You can update the details and apply again.</p>}
          {s?.status === 'SUSPENDED' && <p className="rounded-lg bg-[#fdecec] p-3 text-[13px] text-danger">Your store is suspended. Contact support.</p>}
          <Field label="Store name"><Input value={f.storeName} onChange={(e) => setF({ ...f, storeName: e.target.value })} minLength={3} maxLength={60} required /></Field>
          <Field label="What will you sell?"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} minLength={10} maxLength={500} required /></Field>
          <Button type="submit" loading={m.isPending} disabled={s?.status === 'SUSPENDED'}>Submit application</Button>
        </form>
      )}
    </div>
  );
}

export function SellerDashboard() {
  const { data: s } = useQuery({ queryKey: ['seller-stats'], queryFn: sellerApi.stats });
  if (!s) return <PageLoader />;
  return (
    <div className="space-y-5">
      <h1 className="text-[22px] font-extrabold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Revenue (net of returns)" value={formatMoney(s.revenue)} icon={<Glyph name="banknote" />} />
        <StatCard label="Orders" value={s.orders} icon={<Glyph name="receipt" />} hint={`${s.unitsSold} units sold`} />
        <StatCard label="Awaiting shipment" value={s.pendingShipments} icon={<Glyph name="package" />} hint={s.pendingShipments ? 'Ship soon to keep ratings high' : 'All caught up'} />
        <StatCard label="Active listings" value={s.activeProducts} icon={<Glyph name="tag" />} hint={`${s.lowStock} low-stock variants · ${s.pendingReturns} returns to review`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="card p-4"><h2 className="mb-2 font-bold">Sales, last 14 days</h2><SalesChart data={s.salesByDay} /></div>
        <div className="card p-4"><h2 className="mb-2 font-bold">Top products</h2>
          <ol className="space-y-2 text-[13px]">{s.topProducts.map((p, i) => <li key={p.productId} className="flex gap-2"><span className="font-bold text-brand">{i + 1}</span><span className="line-clamp-1 flex-1">{p.title}</span><span className="text-muted">{p.units} sold</span></li>)}</ol>
          {s.topProducts.length === 0 && <p className="text-muted">No sales yet.</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2"><Link to="/seller/orders"><Button>Process orders</Button></Link><Link to="/seller/products/new"><Button variant="outline">Add a product</Button></Link></div>
    </div>
  );
}

function VariantEditor({ row, onClose }: { row: SellerProductRow; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [edits, setEdits] = useState<Record<number, { price: string; compareAt: string; delta: string }>>({});
  const save = useMutation({
    mutationFn: async () => {
      for (const v of row.variants) {
        const e = edits[v.id];
        if (!e) continue;
        const price = dollarsToCents(e.price || centsToDollars(v.price));
        const cmp = e.compareAt === '' ? null : dollarsToCents(e.compareAt);
        if (price !== v.price || cmp !== v.compareAtPrice) await sellerApi.updatePrice(v.id, price, cmp);
        if (e.delta && Number(e.delta) !== 0) await sellerApi.adjustStock(v.id, Number(e.delta), 'Manual adjustment');
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['seller-products'] }); toast('Inventory & pricing updated'); onClose(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const get = (id: number, k: 'price' | 'compareAt' | 'delta', fallback: string) => edits[id]?.[k] ?? fallback;
  const set = (id: number, k: 'price' | 'compareAt' | 'delta', v: string, base: { price: string; compareAt: string }) => setEdits({ ...edits, [id]: { ...(edits[id] ?? { ...base, delta: '' }), [k]: v } });
  return (
    <Modal open onClose={onClose} title="Inventory & pricing" width="max-w-3xl" footer={<Button onClick={() => save.mutate()} loading={save.isPending}>Save changes</Button>}>
      <p className="mb-2 line-clamp-1 text-[13px] text-muted">{row.title}</p>
      <table className="table-x">
        <thead><tr><th>SKU / option</th><th>Price ($)</th><th>Original ($)</th><th>Stock</th><th>Adjust (+/-)</th></tr></thead>
        <tbody>
          {row.variants.map((v) => {
            const base = { price: centsToDollars(v.price), compareAt: centsToDollars(v.compareAtPrice) };
            return (
              <tr key={v.id}>
                <td><div className="font-mono text-[12px]">{v.sku}</div><div className="text-[12px] text-muted">{Object.values(v.attributes).join(' / ') || 'Default'}</div></td>
                <td><Input className="h-8 w-24" type="number" step="0.01" min="0.01" value={get(v.id, 'price', base.price)} onChange={(e) => set(v.id, 'price', e.target.value, base)} /></td>
                <td><Input className="h-8 w-24" type="number" step="0.01" min="0" value={get(v.id, 'compareAt', base.compareAt)} onChange={(e) => set(v.id, 'compareAt', e.target.value, base)} /></td>
                <td className={v.stock <= 10 ? 'font-bold text-danger' : ''}>{v.stock}</td>
                <td><Input className="h-8 w-20" type="number" step="1" value={get(v.id, 'delta', '')} onChange={(e) => set(v.id, 'delta', e.target.value, base)} placeholder="0" /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Modal>
  );
}

export function SellerProductsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<SellerProductRow | null>(null);
  const res = useQuery({ queryKey: ['seller-products', status, search, page], queryFn: () => sellerApi.products({ status: status || undefined, q: search || undefined, page }) });
  const toggle = useMutation({
    mutationFn: ({ id, s }: { id: number; s: string }) => sellerApi.setProductStatus(id, s),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['seller-products'] }); toast('Listing updated'); }, onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-[22px] font-extrabold">Products</h1><Link to="/seller/products/new"><Button>+ Add product</Button></Link></div>
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2">
          <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} className="border-b-0" tabs={[{ value: '', label: 'All' }, { value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'DRAFT', label: 'Draft' }, { value: 'BANNED', label: 'Removed' }]} />
          <form className="flex gap-2 p-2" onSubmit={(e) => { e.preventDefault(); setSearch(q); setPage(1); }}><Input aria-label="Search your listings" className="h-9" placeholder="Search your listings" value={q} onChange={(e) => setQ(e.target.value)} /><Button size="sm" variant="dark" type="submit" aria-label="Search"><Search size={14} /></Button></form>
        </div>
        {!res.data ? <PageLoader /> : res.data.items.length === 0 ? <EmptyState icon="tag" title="No products" /> : (
          <div className="overflow-x-auto">
            <table className="table-x">
              <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Sold</th><th>Rating</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {res.data.items.map((p) => (
                  <tr key={p.id}>
                    <td><div className="flex items-center gap-2"><img src={p.image} alt="" className="h-11 w-11 rounded object-cover" /><Link to={`/product/${p.slug}`} className="line-clamp-2 max-w-[280px] hover:underline">{p.title}</Link></div></td>
                    <td className="whitespace-nowrap">{formatMoney(p.price)}{p.variantCount > 1 && <span className="text-muted"> · {p.variantCount} SKUs</span>}</td>
                    <td className={p.stock < 20 ? 'font-semibold text-danger' : ''}>{p.stock}</td>
                    <td>{p.soldCount.toLocaleString()}</td>
                    <td>{p.reviewCount ? `★ ${p.rating.toFixed(1)} (${p.reviewCount})` : '—'}</td>
                    <td><StatusBadge status={p.status ?? 'ACTIVE'} /></td>
                    <td className="text-right whitespace-nowrap">
                      <button className="mr-2 text-[13px] font-semibold text-brand hover:underline" onClick={() => setEditing(p)}>Stock & price</button>
                      <Link to={`/seller/products/${p.id}/edit`} className="mr-2 inline-flex items-center gap-1 text-[13px] font-semibold hover:underline"><Pencil size={12} />Edit</Link>
                      {p.status !== 'BANNED' && <button className="text-[13px] text-muted hover:underline" onClick={() => toggle.mutate({ id: p.id, s: p.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}>{p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {res.data && <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={setPage} />}
      {editing && <VariantEditor row={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function SellerOrdersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const res = useQuery({ queryKey: ['seller-orders', status, page], queryFn: () => sellerApi.orders({ status: status || undefined, page }) });
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ['seller-orders'] }); qc.invalidateQueries({ queryKey: ['seller-stats'] }); toast(msg); };
  const ship = useMutation({ mutationFn: (id: number) => sellerApi.ship(id), onSuccess: () => done('Marked as shipped — tracking number generated'), onError: (e) => toast(errorMessage(e), 'error') });
  const advance = useMutation({ mutationFn: sellerApi.advance, onSuccess: (r) => done(`Carrier scan added: ${r.status.replace(/_/g, ' ').toLowerCase()}`), onError: (e) => toast(errorMessage(e), 'error') });
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Orders & shipping</h1>
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={[{ value: 'PENDING', label: 'To ship' }, { value: 'SHIPPED', label: 'Shipped' }, { value: 'IN_TRANSIT', label: 'In transit' }, { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' }, { value: 'DELIVERED', label: 'Delivered' }, { value: '', label: 'All' }]} />
      {!res.data ? <PageLoader /> : res.data.items.length === 0 ? <EmptyState icon="truck" title="Nothing here" text="Orders matching this status will appear here." /> : (
        <div className="space-y-3">
          {res.data.items.map((s) => (
            <div key={s.shipment.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div><b>{s.orderNumber}</b> · {formatDate(s.createdAt)} · Ship to {s.shipTo.fullName}, {s.shipTo.city}</div>
                <div className="flex items-center gap-2"><StatusBadge status={s.shipment.status} /><StatusBadge status={s.paymentStatus} /></div>
              </div>
              <div className="mt-2 flex flex-wrap gap-3">
                {s.items.map((i) => <div key={i.id} className="flex items-center gap-2 text-[12px]"><img src={i.image} alt="" className="h-12 w-12 rounded object-cover" /><div><div className="line-clamp-1 max-w-[220px]">{i.title}</div><div className="text-muted">{i.variantLabel} × {i.quantity}</div></div></div>)}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[13px]">Subtotal <b>{formatMoney(s.subtotal)}</b>{s.shipment.trackingNumber && <span className="ml-3 text-muted">Tracking <span className="font-mono text-ink">{s.shipment.trackingNumber}</span></span>}</div>
                <div className="flex gap-2">
                  {s.shipment.status === 'PENDING' && <Button size="sm" loading={ship.isPending && ship.variables === s.shipment.id} onClick={() => ship.mutate(s.shipment.id)}>Ship now</Button>}
                  {['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(s.shipment.status) && <Button size="sm" variant="outline" onClick={() => advance.mutate(s.shipment.id)}>Simulate next carrier scan</Button>}
                </div>
              </div>
            </div>
          ))}
          <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={setPage} />
        </div>
      )}
    </div>
  );
}

export function ReturnsReview({ fetcher, decide, queryKey }: { fetcher: (p: { status?: string; page?: number }) => ReturnType<typeof sellerApi.returns>; decide: (id: number, approve: boolean, note?: string) => Promise<unknown>; queryKey: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('REQUESTED');
  const res = useQuery({ queryKey: [queryKey, status], queryFn: () => fetcher({ status: status || undefined }) });
  const m = useMutation({
    mutationFn: ({ id, approve }: { id: number; approve: boolean }) => decide(id, approve, approve ? undefined : prompt('Reason for declining (shown to the customer)') ?? undefined),
    onSuccess: (_d, v) => { qc.invalidateQueries({ queryKey: [queryKey] }); toast(v.approve ? 'Approved — refund issued and stock restored' : 'Return declined'); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Returns & refunds</h1>
      <Tabs value={status} onChange={setStatus} tabs={[{ value: 'REQUESTED', label: 'To review' }, { value: 'REFUNDED', label: 'Refunded' }, { value: 'REJECTED', label: 'Declined' }, { value: '', label: 'All' }]} />
      {!res.data ? <PageLoader /> : res.data.items.length === 0 ? <EmptyState icon="undo-2" title="No return requests" /> : res.data.items.map((r) => (
        <div key={r.id} className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]"><div><b>Return #{r.id}</b> · Order {r.orderNumber} · {r.customerName} · {formatDate(r.createdAt)}</div><StatusBadge status={r.status} /></div>
          <div className="mt-2 flex flex-wrap gap-3">{r.items.map((i) => <div key={i.orderItemId} className="flex items-center gap-2 text-[12px]"><img src={i.image} alt="" className="h-12 w-12 rounded object-cover" /><div className="line-clamp-1 max-w-[220px]">{i.title} × {i.quantity}</div></div>)}</div>
          <div className="mt-2 text-[13px]">Reason: <b>{r.reason}</b>{r.details && <span className="text-muted"> — {r.details}</span>}</div>
          <div className="mt-1 text-[13px]">Refund <b>{formatMoney(r.refundAmount)}</b> to {r.refundDestination === 'ORIGINAL' ? 'original payment' : 'credit balance'}{r.decisionNote && <span className="text-muted"> · {r.decisionNote}</span>}</div>
          {r.status === 'REQUESTED' && <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => m.mutate({ id: r.id, approve: true })} loading={m.isPending}>Approve & refund</Button><Button size="sm" variant="outline" onClick={() => m.mutate({ id: r.id, approve: false })}>Decline</Button></div>}
        </div>
      ))}
    </div>
  );
}
export const SellerReturnsPage = () => <ReturnsReview queryKey="seller-returns" fetcher={sellerApi.returns} decide={sellerApi.decideReturn} />;

export function SellerSettingsPage() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ storeName: user?.seller?.storeName ?? '', description: user?.seller?.description ?? '' });
  const m = useMutation({ mutationFn: sellerApi.updateStore, onSuccess: async () => { await refresh(); toast('Store updated'); }, onError: (e) => toast(errorMessage(e), 'error') });
  return (
    <form className="card max-w-xl space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); m.mutate(f); }}>
      <h1 className="text-[22px] font-extrabold">Store settings</h1>
      <Field label="Store name"><Input value={f.storeName} onChange={(e) => setF({ ...f, storeName: e.target.value })} /></Field>
      <Field label="Description"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <div className="text-[13px] text-muted">Public store page: <Link className="text-brand underline" to={`/store/${user?.seller?.slug}`}>/store/{user?.seller?.slug}</Link></div>
      <Button type="submit" loading={m.isPending}>Save</Button>
    </form>
  );
}
