import type { ShippingMethod } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Lock, MapPin, Plus, ShieldCheck, Ticket, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { accountApi, catalogApi, orderApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Feedback';
import { Input, Modal } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatDate, formatMoney } from '../../lib/utils';
import { AddressForm } from '../account/AddressForm';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/useCart';
import { PaymentMethodForm, initialPayment, toPaymentInput, type PaymentState } from './PaymentMethodForm';

/** Red and blue "airmail" stripe under the address card, as on the original checkout. */
const AIRMAIL = 'repeating-linear-gradient(135deg, #e02020 0 14px, transparent 14px 22px, #2a6ad8 22px 36px, transparent 36px 44px)';

/** Green trust panels under the order summary. Every line describes something this build really does. */
function TrustPanels() {
  const tag = 'inline-flex items-center gap-1 rounded-sm bg-trust px-1.5 py-0.5 text-[12px] font-semibold text-white';
  return (
    <div className="card space-y-4 p-4 text-[13px]" data-testid="checkout-trust">
      <div>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[15px] font-bold text-trust"><Truck size={17} />Delivery guarantee</h3>
        <div className="flex flex-wrap gap-1.5"><span className={tag}><Check size={12} strokeWidth={3} />Return if item damaged</span><span className={tag}><Check size={12} strokeWidth={3} />Tracking for every parcel</span><span className={tag}><Check size={12} strokeWidth={3} />Refund to card or credit</span></div>
        <Link to="/help/shipping" className="mt-1.5 inline-block text-muted hover:underline">Learn more ›</Link>
      </div>
      <div>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[15px] font-bold text-trust"><ShieldCheck size={17} />Penu protects your card information</h3>
        <ul className="space-y-1 text-[#444]">
          {['Card numbers are checked and never stored', 'Payments go through a demo processor; no real money moves', 'Sessions use secure httpOnly cookies'].map((t) => <li key={t} className="flex gap-1.5"><Check size={14} className="mt-0.5 shrink-0 text-trust" strokeWidth={3} />{t}</li>)}
        </ul>
      </div>
      <div>
        <h3 className="mb-1 flex items-center gap-1.5 text-[15px] font-bold text-trust"><Lock size={16} />Secure privacy</h3>
        <p className="text-[#555]">Your details stay in this Penu install&apos;s own database and are never sold or shared. <Link to="/help/privacy" className="hover:underline">Learn more ›</Link></p>
      </div>
      <div>
        <h3 className="mb-1 flex items-center gap-1.5 text-[15px] font-bold text-trust"><ShieldCheck size={16} />Penu purchase protection</h3>
        <p className="text-[#555]">Free returns within 90 days and price adjustment within 30 days. <Link to="/help/protection" className="hover:underline">Learn more ›</Link></p>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const { user, refresh } = useAuth();
  const { cart, isLoading } = useCart();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const addresses = useQuery({ queryKey: ['addresses'], queryFn: accountApi.addresses });
  const coupons = useQuery({ queryKey: ['my-coupons'], queryFn: catalogApi.myCoupons });
  const [addressId, setAddressId] = useState<number>();
  const [addOpen, setAddOpen] = useState(false);
  const [shipping, setShipping] = useState<ShippingMethod>('STANDARD');
  const [codeInput, setCodeInput] = useState('');
  const [coupon, setCoupon] = useState<string | null>(null);
  const [pay, setPay] = useState<PaymentState>(initialPayment);
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!addressId && addresses.data?.items.length) setAddressId((addresses.data.items.find((a) => a.isDefault) ?? addresses.data.items[0]).id);
  }, [addresses.data, addressId]);

  const quote = useQuery({ queryKey: ['quote', shipping, coupon, cart?.items.length], queryFn: () => orderApi.quote({ shippingMethod: shipping, couponCode: coupon }), enabled: !!cart?.items.length });
  const addAddress = useMutation({
    mutationFn: accountApi.addAddress,
    onSuccess: (a) => { qc.invalidateQueries({ queryKey: ['addresses'] }); setAddressId(a.id); setAddOpen(false); toast('Address saved'); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const place = useMutation({
    mutationFn: orderApi.place,
    onSuccess: async (r) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ['cart'] }), qc.invalidateQueries({ queryKey: ['orders'] }), refresh()]);
      if (r.payment.status === 'FAILED') { toast(`Payment failed: ${r.payment.message}. You can retry from the order page.`, 'error'); navigate(`/account/orders/${r.orderId}`); }
      else navigate(`/order-success/${r.orderId}`);
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  if (isLoading || addresses.isLoading) return <PageLoader />;
  const items = cart?.items.filter((i) => i.selected && i.available) ?? [];
  if (!items.length) return <Navigate to="/cart" replace />;
  const q = quote.data;
  const couponRejected = coupon && q?.couponMessage && !q.couponCode;

  const submit = () => {
    if (!addressId) return toast('Add a shipping address first', 'error');
    if (couponRejected) return toast(q?.couponMessage ?? 'Coupon cannot be used', 'error');
    const { input, errors } = toPaymentInput(pay);
    setPayErrors(errors ?? {});
    if (!input) return toast('Check your card details', 'error');
    place.mutate({ addressId, shippingMethod: shipping, couponCode: coupon, payment: input });
  };

  return (
    <div className="container-x py-5">
      <h1 className="mb-3 text-[22px] font-extrabold">Checkout</h1>
      <div className="mb-4 flex flex-wrap items-center gap-x-2 rounded-md border border-trust px-3 py-2 text-[14px] font-semibold text-trust" data-testid="checkout-promise">
        <Check size={17} strokeWidth={3} />
        <span>Free shipping on standard orders $10+</span><span aria-hidden>·</span><span>Free returns within 90 days</span><span aria-hidden>·</span><span className="flex items-center gap-1"><Lock size={13} />All data is safeguarded</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <section className="card overflow-hidden p-4 pb-5" style={{ backgroundImage: AIRMAIL, backgroundSize: '100% 4px', backgroundRepeat: 'no-repeat', backgroundPosition: 'bottom' }}>
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-[16px] font-bold"><MapPin size={18} />Shipping address</h2><Button size="sm" variant="outline" onClick={() => setAddOpen(true)}><Plus size={14} />Add new address</Button></div>
            {addresses.data?.items.length === 0 && <p className="text-muted">You have no saved address yet. Add one to continue.</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {addresses.data?.items.map((a) => (
                <label key={a.id} className={cn('cursor-pointer rounded-xl border p-3 text-[13px]', addressId === a.id ? 'border-ink ring-1 ring-ink' : 'border-line')}>
                  <input type="radio" name="address" className="sr-only" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <div className="font-semibold">{a.fullName} <span className="font-normal text-muted">{a.phone}</span> {a.isDefault && <span className="ml-1 rounded bg-brand-soft px-1 text-[11px] text-brand">Default</span>}</div>
                  <div className="text-[#555]">{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.postalCode}, {a.country}</div>
                </label>
              ))}
            </div>
          </section>

          <section className="card p-4">
            <h2 className="mb-3 text-[16px] font-bold">Item details ({items.reduce((n, i) => n + i.quantity, 0)})</h2>
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {items.map((i) => (
                <div key={i.id} className="w-[104px] shrink-0">
                  <div className="relative h-[104px] w-[104px] overflow-hidden">
                    <img src={i.image} alt={i.title} className="h-full w-full object-cover" />
                    {i.quantity > 1 && <span className="absolute right-1 top-1 rounded bg-black/70 px-1 text-[11px] text-white">x{i.quantity}</span>}
                    {i.stock < 20 && <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[11px] font-semibold uppercase text-white">Only {i.stock} left</span>}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1 text-[13px]"><span className={cn('font-bold', i.compareAtPrice && i.compareAtPrice > i.unitPrice ? 'text-brand' : 'text-ink')}>{formatMoney(i.unitPrice)}</span>{i.compareAtPrice && i.compareAtPrice > i.unitPrice && <span className="text-[11px] text-muted line-through">{formatMoney(i.compareAtPrice)}</span>}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-4">
            <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold"><Truck size={18} />Shipping method</h2>
            {(['STANDARD', 'EXPRESS'] as const).map((m) => (
              <label key={m} className={cn('mb-2 flex cursor-pointer items-center justify-between rounded-xl border p-3', shipping === m ? 'border-ink ring-1 ring-ink' : 'border-line')}>
                <span className="flex items-center gap-3">
                  <input type="radio" name="ship" className="accent-[#f26a1b]" checked={shipping === m} onChange={() => setShipping(m)} />
                  <span><span className="font-semibold">{m === 'STANDARD' ? 'Standard' : 'Express'}{shipping === m && q ? (q.shippingFee - q.shippingDiscount === 0 ? <span className="text-trust">: FREE</span> : `: ${formatMoney(q.shippingFee - q.shippingDiscount)}`) : ''}</span>
                    <span className="block text-[12px] text-muted">{m === 'STANDARD' ? '7–12 business days · free over $10' : '3–6 business days · free over $49'}</span></span>
                </span>
                {shipping === m && q && <span className="text-[13px] font-semibold">{q.shippingFee - q.shippingDiscount === 0 ? <span className="text-trust">FREE</span> : formatMoney(q.shippingFee - q.shippingDiscount)}</span>}
              </label>
            ))}
            {q && <p className="text-[12px] text-trust">Estimated delivery: {formatDate(q.estimatedDelivery.from, { month: 'short', day: 'numeric' })} – {formatDate(q.estimatedDelivery.to, { month: 'short', day: 'numeric' })}</p>}
          </section>

          <section className="card p-4">
            <h2 className="mb-3 text-[16px] font-bold">Payment method</h2>
            <PaymentMethodForm value={pay} onChange={setPay} errors={payErrors} creditBalance={user?.creditBalance ?? 0} total={q?.total ?? 0} />
          </section>
        </div>

        <aside className="h-fit space-y-3 lg:sticky lg:top-24">
          <div className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold"><Ticket size={17} />Coupon code</h2>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setCoupon(codeInput.trim().toUpperCase() || null); }}>
              <Input aria-label="Coupon code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="Enter code" className="uppercase" />
              <Button type="submit" variant="dark">Apply</Button>
            </form>
            {coupon && q && <p className={cn('mt-2 text-[12px]', q.couponCode ? 'text-trust' : 'text-danger')}>{q.couponCode ? `✓ ${q.couponCode} applied: ${q.couponMessage}` : q.couponMessage}{' '}<button className="underline" onClick={() => { setCoupon(null); setCodeInput(''); }}>Remove</button></p>}
            {coupons.data && coupons.data.items.filter((c) => c.usable).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {coupons.data.items.filter((c) => c.usable).map((c) => (
                  <button key={c.id} onClick={() => { setCoupon(c.code); setCodeInput(c.code); }} className={cn('rounded-lg border border-dashed px-2 py-1 text-[12px]', coupon === c.code ? 'border-brand bg-brand-soft text-brand' : 'border-[#ccc] hover:border-brand')} title={c.description}>
                    {c.code} · {c.type === 'PERCENT' ? `${c.value}%` : c.type === 'FIXED' ? formatMoney(c.value) : 'Free ship'}{c.minSpend ? ` on ${formatMoney(c.minSpend)}+` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="card p-4">
            <h2 className="mb-3 text-[17px] font-extrabold">Order summary</h2>
            {!q ? <PageLoader /> : (
              <dl className="space-y-2 text-[14px]">
                <div className="flex justify-between"><dt>Item(s) total</dt><dd className="tabular-nums text-muted line-through">{formatMoney(q.itemsOriginal)}</dd></div>
                <div className="flex justify-between"><dt>Item(s) discount</dt><dd className="tabular-nums text-brand">-{formatMoney(q.productSavings)}</dd></div>
                {q.couponDiscount > 0 && <div className="flex justify-between"><dt>Coupon ({q.couponCode})</dt><dd className="tabular-nums text-brand">-{formatMoney(q.couponDiscount)}</dd></div>}
                <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatMoney(q.itemsSubtotal - q.couponDiscount)}</dd></div>
                <div className="flex justify-between"><dt>Shipping</dt><dd className="tabular-nums">{q.shippingFee - q.shippingDiscount === 0 ? <span className="text-trust">FREE</span> : formatMoney(q.shippingFee - q.shippingDiscount)}</dd></div>
                {q.tax > 0 && <div className="flex justify-between"><dt>Estimated tax</dt><dd className="tabular-nums">{formatMoney(q.tax)}</dd></div>}
                <div className="flex items-baseline justify-between border-t border-line pt-3"><dt className="text-[16px] font-bold">Order total</dt><dd className="text-[24px] font-black tabular-nums">{formatMoney(q.total)}</dd></div>
              </dl>
            )}
            {q && q.productSavings + q.couponDiscount + q.shippingDiscount > 0 && <div className="mt-4 rounded-md bg-[#fff4ec] px-3 py-1.5 text-[13px]">Saving a total of <b className="text-brand">{formatMoney(q.productSavings + q.couponDiscount + q.shippingDiscount)}</b> on this order!</div>}
            <Button block size="lg" className="mt-3" loading={place.isPending} disabled={!q || !addressId} onClick={submit}>Submit order ({items.reduce((n, i) => n + i.quantity, 0)})</Button>
            <p className="mt-2 text-center text-[11px] text-muted">By submitting you agree to the demo terms. Items are reserved for 30 minutes until paid. <Link to="/help/protection" className="underline">Purchase protection</Link></p>
          </div>
          <TrustPanels />
        </aside>
      </div>
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add a new address" width="max-w-xl">
        <AddressForm onSubmit={(a) => addAddress.mutate(a)} busy={addAddress.isPending} submitLabel="Save and use this address" />
      </Modal>
    </div>
  );
}
