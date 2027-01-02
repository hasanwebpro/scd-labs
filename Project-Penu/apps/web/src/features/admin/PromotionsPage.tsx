import { IconSelect } from '../../components/ui/IconSelect';
import { Glyph } from '../../components/ui/Glyph';
import { COUPON_TYPES, type BannerDTO, type CouponDTO } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { adminApi, catalogApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { PageLoader, StatusBadge, Tabs } from '../../components/ui/Feedback';
import { Checkbox, Field, Input, Modal, Select } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { centsToDollars, dollarsToCents, errorMessage, formatDateTime, formatMoney, useDebounced } from '../../lib/utils';

const toLocal = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

function useCrud(key: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return (fn: () => Promise<unknown>, msg: string, after?: () => void) =>
    fn().then(() => { qc.invalidateQueries({ queryKey: [key] }); toast(msg); after?.(); }).catch((e) => toast(errorMessage(e), 'error'));
}

function CouponForm({ initial, onSave }: { initial?: CouponDTO; onSave: (b: unknown) => Promise<void> }) {
  const [f, setF] = useState({
    code: initial?.code ?? '', description: initial?.description ?? '', type: initial?.type ?? 'FIXED', value: initial ? (initial.type === 'PERCENT' ? String(initial.value) : centsToDollars(initial.value)) : '',
    minSpend: centsToDollars(initial?.minSpend ?? 0), maxDiscount: centsToDollars(initial?.maxDiscount), startsAt: toLocal(initial?.startsAt), endsAt: toLocal(initial?.endsAt),
    usageLimit: initial?.usageLimit ? String(initial.usageLimit) : '', perUserLimit: String(initial?.perUserLimit ?? 1), newUsersOnly: initial?.newUsersOnly ?? false,
    isActive: initial?.isActive ?? true, isPublic: initial?.isPublic ?? true,
  });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    await onSave({
      code: f.code, description: f.description, type: f.type, value: f.type === 'PERCENT' ? Number(f.value) : f.type === 'FIXED' ? dollarsToCents(f.value || 0) : 0,
      minSpend: dollarsToCents(f.minSpend || 0), maxDiscount: f.maxDiscount ? dollarsToCents(f.maxDiscount) : null, startsAt: fromLocal(f.startsAt), endsAt: fromLocal(f.endsAt),
      usageLimit: f.usageLimit ? Number(f.usageLimit) : null, perUserLimit: Number(f.perUserLimit || 1), newUsersOnly: f.newUsersOnly, isActive: f.isActive, isPublic: f.isPublic,
    }).finally(() => setBusy(false));
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="Code"><Input className="uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>
      <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as CouponDTO['type'] })}>{COUPON_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
      <Field className="col-span-2" label="Description shown to shoppers"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      {f.type !== 'FREE_SHIPPING' && <Field label={f.type === 'PERCENT' ? 'Percent off' : 'Amount off ($)'}><Input type="number" min="0" step={f.type === 'PERCENT' ? '1' : '0.01'} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>}
      <Field label="Minimum spend ($)"><Input type="number" min="0" step="0.01" value={f.minSpend} onChange={(e) => setF({ ...f, minSpend: e.target.value })} /></Field>
      {f.type === 'PERCENT' && <Field label="Max discount ($, optional)"><Input type="number" min="0" step="0.01" value={f.maxDiscount} onChange={(e) => setF({ ...f, maxDiscount: e.target.value })} /></Field>}
      <Field label="Starts (optional)"><Input type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field>
      <Field label="Ends (optional)"><Input type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></Field>
      <Field label="Total usage limit (optional)"><Input type="number" min="1" value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: e.target.value })} /></Field>
      <Field label="Uses per shopper"><Input type="number" min="1" value={f.perUserLimit} onChange={(e) => setF({ ...f, perUserLimit: e.target.value })} /></Field>
      <div className="col-span-2 flex flex-wrap gap-4">
        <Checkbox checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} label="Active" />
        <Checkbox checked={f.isPublic} onChange={(v) => setF({ ...f, isPublic: v })} label="Show in coupon center" />
        <Checkbox checked={f.newUsersOnly} onChange={(v) => setF({ ...f, newUsersOnly: v })} label="First order only (auto-granted on sign-up)" />
      </div>
      <Button className="col-span-2" loading={busy} onClick={submit}>Save coupon</Button>
    </div>
  );
}

function Coupons() {
  const q = useQuery({ queryKey: ['admin-coupons'], queryFn: adminApi.coupons });
  const run = useCrud('admin-coupons');
  const [edit, setEdit] = useState<CouponDTO | 'new' | null>(null);
  if (!q.data) return <PageLoader />;
  return (
    <div className="card">
      <div className="flex justify-end p-3"><Button onClick={() => setEdit('new')}>+ New coupon</Button></div>
      <div className="overflow-x-auto"><table className="table-x">
        <thead><tr><th>Code</th><th>Offer</th><th>Min spend</th><th>Usage</th><th>Window</th><th>Status</th><th /></tr></thead>
        <tbody>{q.data.items.map((c) => (
          <tr key={c.id}>
            <td className="font-mono font-semibold">{c.code}{c.newUsersOnly && <div className="text-[11px] font-normal text-brand">New users</div>}</td>
            <td>{c.type === 'PERCENT' ? `${c.value}%${c.maxDiscount ? ` (max ${formatMoney(c.maxDiscount)})` : ''}` : c.type === 'FIXED' ? formatMoney(c.value) : 'Free shipping'}<div className="max-w-[220px] truncate text-[12px] text-muted">{c.description}</div></td>
            <td>{formatMoney(c.minSpend)}</td><td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
            <td className="text-[12px]">{c.startsAt ? formatDateTime(c.startsAt) : 'Now'} → {c.endsAt ? formatDateTime(c.endsAt) : 'No end'}</td>
            <td><StatusBadge status={c.isActive ? (c.endsAt && new Date(c.endsAt) < new Date() ? 'CLOSED' : 'ACTIVE') : 'INACTIVE'} /></td>
            <td className="whitespace-nowrap text-right"><button aria-label="Edit coupon" className="mr-2" onClick={() => setEdit(c)}><Pencil size={15} /></button><button aria-label="Delete coupon" onClick={() => confirm(`Delete ${c.code}? Redeemed coupons are deactivated instead.`) && run(() => adminApi.deleteCoupon(c.id), 'Coupon removed')}><Trash2 size={15} className="text-danger" /></button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New coupon' : 'Edit coupon'} width="max-w-xl">
        {edit && <CouponForm initial={edit === 'new' ? undefined : edit} onSave={(b) => run(() => (edit === 'new' ? adminApi.createCoupon(b) : adminApi.updateCoupon(edit.id, b)), 'Coupon saved', () => setEdit(null))} />}
      </Modal>
    </div>
  );
}

function DealForm({ onSave }: { onSave: (b: unknown) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const term = useDebounced(search, 300);
  const products = useQuery({ queryKey: ['deal-search', term], queryFn: () => catalogApi.search({ q: term || undefined, pageSize: 8 }) });
  const [slug, setSlug] = useState('');
  const detail = useQuery({ queryKey: ['product', slug], queryFn: () => catalogApi.product(slug), enabled: !!slug });
  const now = new Date();
  const [f, setF] = useState({ variantId: 0, dealPrice: '', startsAt: toLocal(now.toISOString()), endsAt: toLocal(new Date(now.getTime() + 24 * 3600_000).toISOString()), quantityLimit: '100' });
  const variant = detail.data?.variants.find((v) => v.id === f.variantId);
  return (
    <div className="space-y-3">
      <Field label="Find a product"><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search catalogue" /></Field>
      <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto">
        {products.data?.items.map((p) => <button key={p.id} onClick={() => { setSlug(p.slug); setF({ ...f, variantId: 0 }); }} className={`flex items-center gap-2 rounded-lg border p-1.5 text-left text-[12px] ${slug === p.slug ? 'border-brand' : 'border-line'}`}><img src={p.image} alt="" className="h-8 w-8 rounded" /><span className="line-clamp-2">{p.title}</span></button>)}
      </div>
      {detail.data && <Field label="Variant"><Select value={f.variantId} onChange={(e) => setF({ ...f, variantId: Number(e.target.value) })}><option value={0}>Choose variant</option>{detail.data.variants.map((v) => <option key={v.id} value={v.id}>{v.sku} · {Object.values(v.attributes).join('/') || 'Default'} · {formatMoney(v.price)}</option>)}</Select></Field>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Deal price ($)" hint={variant ? `Regular ${formatMoney(variant.price)}` : undefined}><Input type="number" min="0.01" step="0.01" value={f.dealPrice} onChange={(e) => setF({ ...f, dealPrice: e.target.value })} /></Field>
        <Field label="Units at deal price"><Input type="number" min="1" value={f.quantityLimit} onChange={(e) => setF({ ...f, quantityLimit: e.target.value })} /></Field>
        <Field label="Starts"><Input type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field>
        <Field label="Ends"><Input type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></Field>
      </div>
      <Button block disabled={!f.variantId} onClick={() => onSave({ variantId: f.variantId, dealPrice: dollarsToCents(f.dealPrice || 0), startsAt: fromLocal(f.startsAt), endsAt: fromLocal(f.endsAt), quantityLimit: Number(f.quantityLimit) })}>Schedule lightning deal</Button>
    </div>
  );
}

function Deals() {
  const q = useQuery({ queryKey: ['admin-deals'], queryFn: adminApi.deals });
  const run = useCrud('admin-deals');
  const [open, setOpen] = useState(false);
  if (!q.data) return <PageLoader />;
  return (
    <div className="card">
      <div className="flex justify-end p-3"><Button onClick={() => setOpen(true)}>+ New lightning deal</Button></div>
      <div className="overflow-x-auto"><table className="table-x">
        <thead><tr><th>Product</th><th>Deal price</th><th>Claimed</th><th>Window</th><th>Status</th><th /></tr></thead>
        <tbody>{q.data.items.map((d) => (
          <tr key={d.id}>
            <td className="max-w-[320px] truncate">{d.productTitle}</td><td className="font-semibold text-brand">{formatMoney(d.dealPrice)}</td><td>{d.soldCount} / {d.quantityLimit}</td>
            <td className="text-[12px]">{formatDateTime(d.startsAt)} → {formatDateTime(d.endsAt)}</td>
            <td><StatusBadge status={d.isActive ? 'ACTIVE' : new Date(d.startsAt) > new Date() ? 'PENDING' : 'CLOSED'} /></td>
            <td className="text-right"><button aria-label="Delete deal" onClick={() => confirm('Delete this deal?') && run(() => adminApi.deleteDeal(d.id), 'Deal deleted')}><Trash2 size={15} className="text-danger" /></button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Modal open={open} onClose={() => setOpen(false)} title="New lightning deal" width="max-w-xl"><DealForm onSave={(b) => run(() => adminApi.createDeal(b), 'Lightning deal scheduled', () => setOpen(false))} /></Modal>
    </div>
  );
}

function Banners() {
  const q = useQuery({ queryKey: ['admin-banners'], queryFn: adminApi.banners });
  const run = useCrud('admin-banners');
  const [edit, setEdit] = useState<Partial<BannerDTO> | null>(null);
  if (!q.data) return <PageLoader />;
  const save = () => {
    const b = { title: edit?.title, subtitle: edit?.subtitle || null, ctaLabel: edit?.ctaLabel || 'Shop now', link: edit?.link || '/', background: edit?.background || 'linear-gradient(90deg,#fb7701,#ff9f1a)', emoji: edit?.emoji || null, position: Number(edit?.position ?? 0), isActive: edit?.isActive ?? true };
    return run(() => (edit?.id ? adminApi.updateBanner(edit.id, b) : adminApi.createBanner(b)), 'Banner saved', () => setEdit(null));
  };
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Button onClick={() => setEdit({ isActive: true, position: q.data.items.length })}>+ New banner</Button></div>
      <div className="grid gap-3 md:grid-cols-2">
        {q.data.items.map((b) => (
          <div key={b.id} className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="flex h-28 items-center justify-between px-5 text-white" style={{ background: b.background }}><div><div className="text-[22px] font-black">{b.title}</div><div className="text-[12px] opacity-90">{b.subtitle}</div></div><div className="text-5xl"><Glyph name={b.emoji ?? 'shopping-bag'} /></div></div>
            <div className="flex items-center justify-between px-3 py-2 text-[12px]"><span>Position {b.position} · links to {b.link}</span><span className="flex items-center gap-2"><StatusBadge status={b.isActive ? 'ACTIVE' : 'INACTIVE'} /><button aria-label="Edit banner" onClick={() => setEdit(b)}><Pencil size={14} /></button><button aria-label="Delete banner" onClick={() => confirm('Delete banner?') && run(() => adminApi.deleteBanner(b.id), 'Banner deleted')}><Trash2 size={14} className="text-danger" /></button></span></div>
          </div>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit banner' : 'New banner'} width="max-w-xl" footer={<Button block onClick={save}>Save banner</Button>}>
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field className="col-span-2" label="Title"><Input value={edit.title ?? ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field className="col-span-2" label="Subtitle"><Input value={edit.subtitle ?? ''} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></Field>
            <Field label="Button label"><Input value={edit.ctaLabel ?? ''} onChange={(e) => setEdit({ ...edit, ctaLabel: e.target.value })} placeholder="Shop now" /></Field>
            <Field label="Link"><Input value={edit.link ?? ''} onChange={(e) => setEdit({ ...edit, link: e.target.value })} placeholder="/deals" /></Field>
            <Field label="Banner icon"><IconSelect label="Banner icon" value={edit.emoji ?? ''} onChange={(emoji) => setEdit({ ...edit, emoji })} /></Field>
            <Field label="Position"><Input type="number" value={edit.position ?? 0} onChange={(e) => setEdit({ ...edit, position: Number(e.target.value) })} /></Field>
            <Field className="col-span-2" label="CSS background"><Input value={edit.background ?? ''} onChange={(e) => setEdit({ ...edit, background: e.target.value })} placeholder="linear-gradient(90deg,#fb7701,#ff9f1a)" /></Field>
            <Checkbox checked={edit.isActive ?? true} onChange={(v) => setEdit({ ...edit, isActive: v })} label="Active" />
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function PromotionsPage() {
  const [tab, setTab] = useState('coupons');
  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-extrabold">Promotions</h1>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'coupons', label: 'Coupons' }, { value: 'deals', label: 'Lightning deals' }, { value: 'banners', label: 'Home banners' }]} />
      {tab === 'coupons' ? <Coupons /> : tab === 'deals' ? <Deals /> : <Banners />}
    </div>
  );
}
