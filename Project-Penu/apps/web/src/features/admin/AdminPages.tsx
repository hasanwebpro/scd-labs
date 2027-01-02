import { IconSelect } from '../../components/ui/IconSelect';
import { Glyph } from '../../components/ui/Glyph';
import { ROLES, type OrderDTO } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Package, Search, Store, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, catalogApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { SalesChart, StatCard } from '../../components/ui/Charts';
import { EmptyState, PageLoader, Pagination, StatusBadge, Tabs } from '../../components/ui/Feedback';
import { Field, Input, Modal, Select } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { errorMessage, formatDate, formatDateTime, formatMoney, titleCase } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';
import { ReturnsReview } from '../seller/SellerPages';
import { TicketThread } from '../support/SupportPages';
import { TrackingTimeline } from '../orders/TrackingTimeline';

function useAdminMutation<T>(fn: (v: T) => Promise<unknown>, keys: string[], msg: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({ mutationFn: fn, onSuccess: () => { keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast(msg); }, onError: (e) => toast(errorMessage(e), 'error') });
}

function Toolbar({ children, onSearch, placeholder }: { children?: ReactNode; onSearch: (q: string) => void; placeholder: string }) {
  const [q, setQ] = useState('');
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-2">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onSearch(q); }}><Input className="h-9 w-56" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} /><Button size="sm" variant="dark" type="submit" aria-label="Search"><Search size={14} /></Button></form>
    </div>
  );
}

export function AdminDashboard() {
  const { data: s } = useQuery({ queryKey: ['admin-stats'], queryFn: adminApi.stats, refetchInterval: 60_000 });
  if (!s) return <PageLoader />;
  return (
    <div className="space-y-5">
      <h1 className="text-[22px] font-extrabold">Platform overview</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Gross merchandise value" value={formatMoney(s.gmv)} icon={<Banknote size={22} aria-hidden />} hint={`${s.orders} paid orders`} />
        <StatCard label="Users" value={s.users} icon={<Users size={22} aria-hidden />} />
        <StatCard label="Active sellers" value={s.sellers} icon={<Store size={22} aria-hidden />} hint={s.pendingSellers ? `${s.pendingSellers} awaiting approval` : 'No pending applications'} />
        <StatCard label="Live products" value={s.products} icon={<Package size={22} aria-hidden />} hint={`${s.openTickets} open tickets · ${s.pendingReturns} returns`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="card p-4"><h2 className="mb-2 font-bold">GMV, last 14 days</h2><SalesChart data={s.salesByDay} /></div>
        <div className="card p-4"><h2 className="mb-2 font-bold">Orders by status</h2>
          <ul className="space-y-2 text-[13px]">{Object.entries(s.ordersByStatus).map(([k, v]) => <li key={k} className="flex items-center justify-between"><StatusBadge status={k} /><b>{v}</b></li>)}</ul>
        </div>
      </div>
      <div className="card p-4"><h2 className="mb-2 font-bold">Best-selling products</h2>
        <table className="table-x"><thead><tr><th>#</th><th>Product</th><th>Units</th><th>Revenue</th></tr></thead>
          <tbody>{s.topProducts.map((p, i) => <tr key={p.productId}><td>{i + 1}</td><td className="max-w-[420px] truncate">{p.title}</td><td>{p.units}</td><td>{formatMoney(p.revenue)}</td></tr>)}</tbody></table>
      </div>
      <div className="flex flex-wrap gap-2">
        {s.pendingSellers > 0 && <Link to="/admin/sellers"><Button>Review {s.pendingSellers} seller application(s)</Button></Link>}
        {s.openTickets > 0 && <Link to="/admin/support"><Button variant="outline">Answer {s.openTickets} ticket(s)</Button></Link>}
      </div>
    </div>
  );
}

export function AdminUsers() {
  const { user: me } = useAuth();
  const [filter, setFilter] = useState({ q: '', role: '', status: '', page: 1 });
  const res = useQuery({ queryKey: ['admin-users', filter], queryFn: () => adminApi.users({ ...filter, q: filter.q || undefined, role: filter.role || undefined, status: filter.status || undefined }) });
  const update = useAdminMutation(({ id, b }: { id: number; b: { role?: string; status?: string } }) => adminApi.updateUser(id, b), ['admin-users'], 'User updated');
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Users</h1>
      <div className="card">
        <Toolbar placeholder="Name or email" onSearch={(q) => setFilter({ ...filter, q, page: 1 })}>
          <Select aria-label="Filter by role" className="h-9 w-36" value={filter.role} onChange={(e) => setFilter({ ...filter, role: e.target.value, page: 1 })}><option value="">All roles</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</Select>
          <Select aria-label="Filter by status" className="h-9 w-36" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 1 })}><option value="">Any status</option><option>ACTIVE</option><option>BANNED</option></Select>
        </Toolbar>
        {!res.data ? <PageLoader /> : (
          <div className="overflow-x-auto"><table className="table-x">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Credit</th><th>Joined</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{res.data.items.map((u) => (
              <tr key={u.id}>
                <td><div className="font-semibold">{u.name}</div><div className="text-[12px] text-muted">{u.email}</div></td>
                <td><Select aria-label="Role" className="h-8 w-32" value={u.role} disabled={u.id === me?.id} onChange={(e) => update.mutate({ id: u.id, b: { role: e.target.value } })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</Select></td>
                <td><StatusBadge status={u.status} /></td><td>{formatMoney(u.creditBalance)}</td><td>{formatDate(u.createdAt)}</td>
                <td className="text-right">{u.id !== me?.id && <Button size="sm" variant={u.status === 'BANNED' ? 'outline' : 'danger'} onClick={() => (u.status === 'BANNED' || confirm(`Suspend ${u.email}? They will be signed out.`)) && update.mutate({ id: u.id, b: { status: u.status === 'BANNED' ? 'ACTIVE' : 'BANNED' } })}>{u.status === 'BANNED' ? 'Reactivate' : 'Suspend'}</Button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {res.data && <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={(page) => setFilter({ ...filter, page })} />}
    </div>
  );
}

export function AdminSellers() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const res = useQuery({ queryKey: ['admin-sellers', status, q], queryFn: () => adminApi.sellers({ status: status || undefined, q: q || undefined }) });
  const update = useAdminMutation(({ id, s }: { id: number; s: string }) => adminApi.updateSeller(id, s), ['admin-sellers', 'admin-stats'], 'Seller updated');
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Sellers</h1>
      <div className="card">
        <Toolbar placeholder="Store name" onSearch={setQ}><Tabs className="border-b-0" value={status} onChange={setStatus} tabs={[{ value: '', label: 'All' }, { value: 'PENDING', label: 'Pending' }, { value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }, { value: 'REJECTED', label: 'Rejected' }]} /></Toolbar>
        {!res.data ? <PageLoader /> : res.data.items.length === 0 ? <EmptyState icon="store" title="No sellers" /> : (
          <div className="overflow-x-auto"><table className="table-x">
            <thead><tr><th>Store</th><th>Owner</th><th>Products</th><th>Sold</th><th>Rating</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{res.data.items.map((s) => (
              <tr key={s.id}>
                <td><div className="font-semibold">{s.storeName}</div><div className="line-clamp-1 max-w-[260px] text-[12px] text-muted">{s.description}</div></td>
                <td className="text-[12px]">{s.ownerEmail}</td><td>{s.productCount}</td><td>{(s.totalSold ?? 0).toLocaleString()}</td><td>{s.rating ? `★ ${s.rating}` : '—'}</td><td><StatusBadge status={s.status} /></td>
                <td className="space-x-1 text-right whitespace-nowrap">
                  {s.status !== 'ACTIVE' && <Button size="sm" onClick={() => update.mutate({ id: s.id, s: 'ACTIVE' })}>{s.status === 'PENDING' ? 'Approve' : 'Reactivate'}</Button>}
                  {s.status === 'PENDING' && <Button size="sm" variant="outline" onClick={() => update.mutate({ id: s.id, s: 'REJECTED' })}>Reject</Button>}
                  {s.status === 'ACTIVE' && <Button size="sm" variant="danger" onClick={() => confirm('Suspend this store? Its listings will be hidden.') && update.mutate({ id: s.id, s: 'SUSPENDED' })}>Suspend</Button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}

export function AdminProducts() {
  const [filter, setFilter] = useState({ q: '', status: '', page: 1 });
  const res = useQuery({ queryKey: ['admin-products', filter], queryFn: () => adminApi.products({ q: filter.q || undefined, status: filter.status || undefined, page: filter.page }) });
  const update = useAdminMutation(({ id, s }: { id: number; s: string }) => adminApi.setProductStatus(id, s), ['admin-products'], 'Listing updated');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[22px] font-extrabold">Product management</h1>
        <Link to="/admin/products/new" className="rounded-full bg-brand px-4 py-2 text-[13px] font-bold text-white">Add product</Link>
      </div>
      <div className="card">
        <Toolbar placeholder="Search products" onSearch={(q) => setFilter({ ...filter, q, page: 1 })}>
          <Tabs className="border-b-0" value={filter.status} onChange={(status) => setFilter({ ...filter, status, page: 1 })} tabs={[{ value: '', label: 'All' }, { value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'BANNED', label: 'Removed' }]} />
        </Toolbar>
        {!res.data ? <PageLoader /> : (
          <div className="overflow-x-auto"><table className="table-x">
            <thead><tr><th>Product</th><th>Seller</th><th>Price</th><th>Stock</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{res.data.items.map((p) => (
              <tr key={p.id}>
                <td><div className="flex items-center gap-2"><img src={p.image} alt="" className="h-10 w-10 rounded object-cover" /><Link to={`/product/${p.slug}`} className="line-clamp-2 max-w-[300px] hover:underline">{p.title}</Link></div></td>
                <td className="text-[12px]">{p.sellerName}</td><td>{formatMoney(p.price)}</td><td>{p.stock}</td><td><StatusBadge status={p.status ?? 'ACTIVE'} /></td>
                <td className="whitespace-nowrap text-right"><Link to={`/admin/products/${p.id}/edit`} className="mr-3 text-[13px] font-semibold text-brand hover:underline">Edit</Link>{p.status === 'BANNED' ? <Button size="sm" variant="outline" onClick={() => update.mutate({ id: p.id, s: 'ACTIVE' })}>Restore</Button> : <Button size="sm" variant="danger" onClick={() => confirm('Remove this listing from the marketplace?') && update.mutate({ id: p.id, s: 'BANNED' })}>Remove</Button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {res.data && <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={(page) => setFilter({ ...filter, page })} />}
    </div>
  );
}

function AdminOrderModal({ order, onClose }: { order: OrderDTO; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-orders'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); };
  const setStatus = useMutation({ mutationFn: (s: string) => adminApi.setOrderStatus(order.id, s), onSuccess: () => { refresh(); toast('Order updated'); onClose(); }, onError: (e) => toast(errorMessage(e), 'error') });
  const ship = useMutation({ mutationFn: adminApi.ship, onSuccess: () => { refresh(); toast('Parcel shipped, tracking number created'); onClose(); }, onError: (e) => toast(errorMessage(e), 'error') });
  const advance = useMutation({ mutationFn: adminApi.advanceShipment, onSuccess: () => { refresh(); toast('Tracking advanced'); onClose(); }, onError: (e) => toast(errorMessage(e), 'error') });
  return (
    <Modal open onClose={onClose} title={`Order ${order.orderNumber}`} width="max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px]"><StatusBadge status={order.status} /><StatusBadge status={order.paymentStatus} /><span>{order.customerName} · {formatDateTime(order.createdAt)} · {titleCase(order.paymentMethod)} · Total <b>{formatMoney(order.total)}</b></span></div>
      <div className="mb-4 flex flex-wrap gap-2">
        {order.canCancel && <Button size="sm" variant="danger" loading={setStatus.isPending} onClick={() => confirm('Cancel and refund this order?') && setStatus.mutate('CANCELLED')}>Cancel & refund</Button>}
        {order.status === 'SHIPPED' && <Button size="sm" variant="dark" onClick={() => setStatus.mutate('DELIVERED')}>Mark delivered</Button>}
      </div>
      {order.shipments.map((s) => (
        <div key={s.id} className="mb-4 rounded-xl border border-line p-3">
          <div className="mb-2 flex items-center justify-between text-[13px]"><b>{s.sellerName}</b>{s.status === 'PENDING' && ['AWAITING_SHIPMENT', 'SHIPPED'].includes(order.status) && <Button size="sm" variant="dark" loading={ship.isPending} onClick={() => ship.mutate(s.id)}>Ship now</Button>}{['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(s.status) && <Button size="sm" variant="outline" onClick={() => advance.mutate(s.id)}>Advance tracking</Button>}</div>
          <TrackingTimeline shipment={s} />
        </div>
      ))}
      <table className="table-x"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Returned</th></tr></thead>
        <tbody>{order.items.map((i) => <tr key={i.id}><td className="max-w-[360px] truncate">{i.title}<div className="text-[12px] text-muted">{i.variantLabel}</div></td><td>{i.quantity}</td><td>{formatMoney(i.unitPrice)}</td><td>{i.returnedQuantity}</td></tr>)}</tbody></table>
    </Modal>
  );
}

export function AdminOrders() {
  const [filter, setFilter] = useState({ q: '', status: '', page: 1 });
  const [open, setOpen] = useState<OrderDTO | null>(null);
  const res = useQuery({ queryKey: ['admin-orders', filter], queryFn: () => adminApi.orders({ q: filter.q || undefined, status: filter.status || undefined, page: filter.page }) });
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Orders</h1>
      <div className="card">
        <Toolbar placeholder="Order number or item" onSearch={(q) => setFilter({ ...filter, q, page: 1 })}>
          <Select aria-label="Filter by status" className="h-9 w-48" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 1 })}>
            <option value="">All statuses</option>{['PENDING_PAYMENT', 'AWAITING_SHIPMENT', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </Toolbar>
        {!res.data ? <PageLoader /> : (
          <div className="overflow-x-auto"><table className="table-x">
            <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th><th /></tr></thead>
            <tbody>{res.data.items.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-[#fafafa]" onClick={() => setOpen(o)}>
                <td className="font-mono text-[12px]">{o.orderNumber}</td><td>{o.customerName}</td><td>{formatDate(o.createdAt)}</td><td>{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                <td>{formatMoney(o.total)}</td><td><StatusBadge status={o.status} /></td><td><StatusBadge status={o.paymentStatus} /></td><td className="text-brand">View</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {res.data && <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={(page) => setFilter({ ...filter, page })} />}
      {open && <AdminOrderModal order={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export const AdminReturns = () => <ReturnsReview queryKey="admin-returns" fetcher={adminApi.returns} decide={adminApi.decideReturn} />;

export function AdminSupport() {
  const [status, setStatus] = useState('OPEN');
  const [active, setActive] = useState<number | null>(null);
  const res = useQuery({ queryKey: ['admin-tickets', status], queryFn: () => adminApi.tickets({ status: status || undefined }) });
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Support tickets</h1>
      <Tabs value={status} onChange={(s) => { setStatus(s); setActive(null); }} tabs={[{ value: 'OPEN', label: 'Needs reply' }, { value: 'AWAITING_CUSTOMER', label: 'Awaiting customer' }, { value: 'RESOLVED', label: 'Resolved' }, { value: 'CLOSED', label: 'Closed' }, { value: '', label: 'All' }]} />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="card divide-y divide-line">
          {!res.data ? <PageLoader /> : res.data.items.length === 0 ? <EmptyState icon="message-circle" title="No tickets" /> : res.data.items.map((t) => (
            <button key={t.id} onClick={() => setActive(t.id)} className={`block w-full px-4 py-3 text-left hover:bg-[#fafafa] ${active === t.id ? 'bg-brand-soft' : ''}`}>
              <div className="flex justify-between gap-2"><span className="line-clamp-1 font-semibold">{t.subject}</span><StatusBadge status={t.status} /></div>
              <div className="text-[12px] text-muted">{t.customerName} · {titleCase(t.category)} · {formatDateTime(t.updatedAt)}</div>
              <div className="line-clamp-1 text-[12px] text-[#555]">{t.lastMessage}</div>
            </button>
          ))}
        </div>
        <div>{active ? <TicketThread key={active} id={active} staff /> : <div className="card"><EmptyState icon="pointer" title="Select a ticket" /></div>}</div>
      </div>
    </div>
  );
}

export function AdminCategories() {
  const { data } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories });
  const [f, setF] = useState({ name: '', icon: 'shopping-bag', parentId: '' });
  const create = useAdminMutation(() => adminApi.createCategory({ name: f.name, icon: f.icon, parentId: f.parentId ? Number(f.parentId) : null }), ['categories'], 'Category created');
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Categories</h1>
      <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); create.mutate(undefined); setF({ name: '', icon: 'shopping-bag', parentId: '' }); }}>
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} /></Field>
        <Field label="Icon"><IconSelect label="Icon" value={f.icon} onChange={(icon) => setF({ ...f, icon })} /></Field>
        <Field label="Parent"><Select value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}><option value="">Top level</option>{data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Button type="submit" loading={create.isPending}>Add category</Button>
      </form>
      <div className="card p-4"><ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {data?.items.map((c) => <li key={c.id} className="rounded-lg bg-[#fafafa] p-3"><div className="font-semibold"><Glyph name={c.icon} /> {c.name}</div>{c.children?.length ? <div className="mt-1 text-[12px] text-muted">{c.children.map((ch) => ch.name).join(' · ')}</div> : null}</li>)}
      </ul></div>
    </div>
  );
}

export function AdminAudit() {
  const [page, setPage] = useState(1);
  const res = useQuery({ queryKey: ['admin-audit', page], queryFn: () => adminApi.audit(page) });
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Audit log</h1>
      <div className="card overflow-x-auto">
        {!res.data ? <PageLoader /> : res.data.items.length === 0 ? <EmptyState icon="scroll-text" title="No privileged actions yet" /> : (
          <table className="table-x"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
            <tbody>{res.data.items.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDateTime(a.createdAt)}</td><td>{a.actorName}</td><td className="font-mono text-[12px]">{a.action}</td><td>{a.entity} #{a.entityId}</td><td className="max-w-[320px] truncate font-mono text-[11px] text-muted">{a.details}</td></tr>)}</tbody></table>
        )}
      </div>
      {res.data && <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={setPage} />}
    </div>
  );
}
