import { changePasswordSchema, type AddressDTO } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { accountApi, authApi, catalogApi, returnApi, wishlistApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { Badge, EmptyState, PageLoader, StatusBadge } from '../../components/ui/Feedback';
import { Field, Input, Modal } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatDate, formatMoney, titleCase } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';
import { ProductGrid } from '../catalog/ProductCard';
import { AddressForm } from './AddressForm';

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const m = useMutation({ mutationFn: accountApi.updateProfile, onSuccess: async () => { await refresh(); toast('Profile updated'); }, onError: (e) => toast(errorMessage(e), 'error') });
  return (
    <div className="card max-w-xl p-5">
      <h1 className="mb-4 text-[20px] font-extrabold">Your profile</h1>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); m.mutate({ name, phone: phone || null }); }}>
        <Field label="Email"><Input value={user?.email ?? ''} disabled /></Field>
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} minLength={2} required /></Field>
        <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <div className="text-[13px] text-muted">Member since {formatDate(user?.createdAt)} · Role: {titleCase(user?.role ?? '')}</div>
        <Button type="submit" loading={m.isPending}>Save changes</Button>
      </form>
    </div>
  );
}

export function SecurityPage() {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => { toast('Password changed. Other devices were signed out.'); setF({ currentPassword: '', newPassword: '', confirm: '' }); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = changePasswordSchema.safeParse(f);
    const errs: Record<string, string> = r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
    if (f.newPassword !== f.confirm) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    if (!Object.keys(errs).length) m.mutate({ currentPassword: f.currentPassword, newPassword: f.newPassword });
  };
  return (
    <div className="card max-w-xl p-5">
      <h1 className="mb-4 text-[20px] font-extrabold">Account security</h1>
      <form className="space-y-3" onSubmit={submit} noValidate>
        <Field label="Current password" error={errors.currentPassword}><Input type="password" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
        <Field label="New password" error={errors.newPassword} hint="8+ characters with a letter and a number"><Input type="password" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></Field>
        <Field label="Confirm new password" error={errors.confirm}><Input type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
        <Button type="submit" loading={m.isPending}>Change password</Button>
      </form>
    </div>
  );
}

export function AddressesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['addresses'], queryFn: accountApi.addresses });
  const [editing, setEditing] = useState<AddressDTO | 'new' | null>(null);
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ['addresses'] }); setEditing(null); toast(msg); };
  const save = useMutation({
    mutationFn: (a: Parameters<typeof accountApi.addAddress>[0]) => (editing && editing !== 'new' ? accountApi.updateAddress(editing.id, a) : accountApi.addAddress(a)),
    onSuccess: () => done('Address saved'), onError: (e) => toast(errorMessage(e), 'error'),
  });
  const del = useMutation({ mutationFn: accountApi.deleteAddress, onSuccess: () => done('Address deleted'), onError: (e) => toast(errorMessage(e), 'error') });
  if (!q.data) return <PageLoader />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h1 className="text-[20px] font-extrabold">Addresses</h1><Button onClick={() => setEditing('new')}><Plus size={16} />Add address</Button></div>
      {q.data.items.length === 0 ? <EmptyState icon="map-pin" title="No saved addresses" /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {q.data.items.map((a) => (
            <div key={a.id} className={cn('card p-4 text-[13px]', a.isDefault && 'border-brand')}>
              <div className="flex justify-between"><div className="font-bold">{a.fullName} {a.isDefault && <Badge tone="orange">Default</Badge>}</div>
                <div className="flex gap-2"><button aria-label="Edit address" onClick={() => setEditing(a)}><Pencil size={16} /></button><button aria-label="Delete address" onClick={() => confirm('Delete this address?') && del.mutate(a.id)}><Trash2 size={16} className="text-danger" /></button></div></div>
              <div className="text-[#555]">{a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.postalCode}, {a.country}</div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add address' : 'Edit address'} width="max-w-xl">
        {editing && <AddressForm initial={editing === 'new' ? undefined : editing} busy={save.isPending} onSubmit={(a) => save.mutate(a)} />}
      </Modal>
    </div>
  );
}

export function CouponsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const mine = useQuery({ queryKey: ['my-coupons'], queryFn: catalogApi.myCoupons });
  const avail = useQuery({ queryKey: ['coupons'], queryFn: catalogApi.coupons });
  const [code, setCode] = useState('');
  const claim = useMutation({
    mutationFn: catalogApi.claimCoupon,
    onSuccess: (c) => { toast(`${c.code} added`); setCode(''); qc.invalidateQueries({ queryKey: ['my-coupons'] }); qc.invalidateQueries({ queryKey: ['coupons'] }); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const Ticket = ({ c, action }: { c: NonNullable<typeof mine.data>['items'][number]; action?: React.ReactNode }) => (
    <div className={cn('flex overflow-hidden rounded-xl border', c.usable === false ? 'border-line opacity-60' : 'border-[#ffd2b3]')}>
      <div className="flex w-28 flex-col items-center justify-center bg-brand p-2 text-center text-white"><div className="text-[18px] font-black leading-tight">{c.type === 'PERCENT' ? `${c.value}% OFF` : c.type === 'FIXED' ? `${formatMoney(c.value)} OFF` : 'FREE SHIP'}</div></div>
      <div className="flex flex-1 items-center justify-between gap-2 p-3">
        <div className="text-[13px]"><div className="font-semibold">{c.description}</div><div className="text-muted">Code <span className="font-mono">{c.code}</span>{c.endsAt ? ` · until ${formatDate(c.endsAt)}` : ''}{c.usable === false ? ' · used or not applicable' : ''}</div></div>
        {action}
      </div>
    </div>
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-3 text-[20px] font-extrabold">Coupons & offers</h1>
        <form className="flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) claim.mutate(code.trim().toUpperCase()); }}>
          <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Have a code? Enter it here" className="uppercase" />
          <Button type="submit" variant="dark" loading={claim.isPending}>Redeem</Button>
        </form>
      </div>
      <section><h2 className="mb-2 font-bold">Your coupons</h2>
        {mine.data?.items.length ? <div className="grid gap-3 lg:grid-cols-2">{mine.data.items.map((c) => <Ticket key={c.id} c={c} action={c.usable ? <Link to="/cart"><Button size="sm">Use</Button></Link> : null} />)}</div> : <p className="text-muted">No coupons yet.</p>}
      </section>
      <section><h2 className="mb-2 font-bold">Available to claim</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {avail.data?.items.map((c) => <Ticket key={c.id} c={c} action={<Button size="sm" variant={c.claimed ? 'outline' : 'dark'} disabled={c.claimed || claim.isPending} onClick={() => claim.mutate(c.code)}>{c.claimed ? 'Claimed' : 'Claim'}</Button>} />)}
        </div>
      </section>
    </div>
  );
}

export function WishlistPage() {
  const q = useQuery({ queryKey: ['wishlist'], queryFn: wishlistApi.list });
  if (!q.data) return <PageLoader />;
  return (
    <div>
      <h1 className="mb-4 text-[20px] font-extrabold">Wishlist ({q.data.items.length})</h1>
      {q.data.items.length ? <ProductGrid items={q.data.items} className="lg:grid-cols-4 xl:grid-cols-5" /> : <EmptyState icon="heart" title="Your wishlist is empty" text="Tap the heart on any item to save it for later." />}
    </div>
  );
}

export function HistoryPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['history'], queryFn: catalogApi.recentlyViewed });
  const clear = useMutation({ mutationFn: catalogApi.clearRecentlyViewed, onSuccess: () => qc.invalidateQueries({ queryKey: ['history'] }) });
  if (!q.data) return <PageLoader />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h1 className="text-[20px] font-extrabold">Browsing history</h1>{q.data.items.length > 0 && <Button variant="outline" size="sm" onClick={() => clear.mutate()}>Clear history</Button>}</div>
      {q.data.items.length ? <ProductGrid items={q.data.items} className="lg:grid-cols-4 xl:grid-cols-5" /> : <EmptyState icon="clock" title="No recently viewed items" text="Items you view will show up here and improve your recommendations." />}
    </div>
  );
}

export function ReturnsPage() {
  const q = useQuery({ queryKey: ['returns'], queryFn: () => returnApi.list() });
  if (!q.data) return <PageLoader />;
  return (
    <div>
      <h1 className="mb-4 text-[20px] font-extrabold">Returns & refunds</h1>
      {q.data.items.length === 0 ? <EmptyState icon="undo-2" title="No returns yet" text="You can start a return from a delivered order within 90 days." /> : (
        <div className="space-y-3">
          {q.data.items.map((r) => (
            <div key={r.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]"><div className="font-bold">Return #{r.id} · <Link className="font-normal underline" to={`/account/orders/${r.orderId}`}>Order {r.orderNumber}</Link></div><StatusBadge status={r.status} /></div>
              <div className="mt-2 flex gap-2">{r.items.map((i) => <img key={i.orderItemId} src={i.image} alt={i.title} title={`${i.title} × ${i.quantity}`} className="h-14 w-14 rounded-lg object-cover" />)}</div>
              <div className="mt-2 text-[13px] text-[#555]">Reason: {r.reason} · Refund {formatMoney(r.refundAmount)} to {r.refundDestination === 'ORIGINAL' ? 'original payment' : 'credit balance'} · Requested {formatDate(r.createdAt)}</div>
              {r.decisionNote && <div className="mt-1 text-[13px] text-muted">Note: {r.decisionNote}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
