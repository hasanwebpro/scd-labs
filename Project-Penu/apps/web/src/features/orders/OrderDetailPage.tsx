import type { OrderItemDTO } from '@temo/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { ErrorState, PageLoader, StatusBadge } from '../../components/ui/Feedback';
import { useToast } from '../../components/ui/Toast';
import { errorMessage, formatDate, formatDateTime, formatMoney, titleCase } from '../../lib/utils';
import { PayModal, ReturnModal, ReviewModal, useOrderInvalidation } from './OrderActions';
import { TrackingTimeline } from './TrackingTimeline';

export default function OrderDetailPage() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ['order', Number(id)], queryFn: () => orderApi.get(Number(id)), refetchInterval: 30_000 });
  const [paying, setPaying] = useState(false);
  const [returning, setReturning] = useState(false);
  const [reviewing, setReviewing] = useState<OrderItemDTO | null>(null);
  const toast = useToast();
  const invalidate = useOrderInvalidation();
  const act = useMutation({
    mutationFn: (a: 'cancel' | 'confirm') => (a === 'cancel' ? orderApi.cancel(Number(id)) : orderApi.confirmReceived(Number(id))),
    onSuccess: async (_o, a) => { await invalidate(); toast(a === 'cancel' ? 'Order cancelled. Any payment has been refunded.' : 'Thanks for confirming delivery!'); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  if (q.isError) return <ErrorState message={errorMessage(q.error)} />;
  const o = q.data;
  if (!o) return <PageLoader />;
  const failed = o.payments.find((p) => p.status === 'FAILED');
  const inTransit = o.shipments.some((s) => ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(s.status));

  return (
    <div className="space-y-4">
      <Link to="/account/orders" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"><ArrowLeft size={14} />Back to orders</Link>
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h1 className="text-[18px] font-extrabold">Order {o.orderNumber}</h1><div className="text-[13px] text-muted">Placed {formatDateTime(o.createdAt)}</div></div>
          <div className="flex items-center gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.paymentStatus} /></div>
        </div>
        {o.status === 'PENDING_PAYMENT' && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fff7d6] p-3 text-[13px]">
            <span>{failed ? <>Payment failed: <b>{failed.message}</b>. </> : null}Complete payment within 30 minutes or the order is cancelled automatically.</span>
            <Button size="sm" onClick={() => setPaying(true)}>Pay {formatMoney(o.total)}</Button>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {o.canCancel && <Button size="sm" variant="outline" loading={act.isPending} onClick={() => { if (confirm('Cancel this order? Items will be released and any payment refunded.')) act.mutate('cancel'); }}>Cancel order</Button>}
          {inTransit && <Button size="sm" variant="dark" loading={act.isPending} onClick={() => act.mutate('confirm')}>Confirm received</Button>}
          {o.canReturn && <Button size="sm" variant="secondary" onClick={() => setReturning(true)}>Return / refund</Button>}
          <Link to={`/support?orderId=${o.id}`}><Button size="sm" variant="ghost"><MessageCircle size={14} />Contact support</Button></Link>
        </div>
        {o.returnDeadline && o.canReturn && <p className="mt-2 text-[12px] text-muted">Free returns until {formatDate(o.returnDeadline)}</p>}
      </div>

      {o.shipments.map((s, idx) => (
        <div key={s.id} className="card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <div className="font-bold">Package {idx + 1} of {o.shipments.length} · <span className="font-normal">sold by {s.sellerName}</span></div>
            {s.trackingNumber && <div className="text-muted">{s.carrier} · Tracking <span className="font-mono text-ink">{s.trackingNumber}</span></div>}
          </div>
          <TrackingTimeline shipment={s} />
          <div className="mt-4 divide-y divide-line">
            {o.items.filter((i) => s.itemIds.includes(i.id)).map((i) => (
              <div key={i.id} className="flex items-center gap-3 py-3">
                <Link to={`/product/${i.slug}`}><img src={i.image} alt="" className="h-16 w-16 rounded-lg object-cover" /></Link>
                <div className="min-w-0 flex-1 text-[13px]">
                  <Link to={`/product/${i.slug}`} className="line-clamp-1 hover:underline">{i.title}</Link>
                  <div className="text-muted">{i.variantLabel} · {formatMoney(i.unitPrice)} × {i.quantity}{i.returnedQuantity > 0 && <span className="ml-2 text-trust">{i.returnedQuantity} returned</span>}</div>
                </div>
                {s.status === 'DELIVERED' && (i.reviewed ? <span className="text-[12px] text-trust">✓ Reviewed</span> : <Button size="sm" variant="outline" onClick={() => setReviewing(i)}>Review</Button>)}
              </div>
            ))}
          </div>
        </div>
      ))}
      {o.shipments.length === 0 && (
        <div className="card divide-y divide-line p-4">
          {o.items.map((i) => <div key={i.id} className="flex items-center gap-3 py-2 text-[13px]"><img src={i.image} alt="" className="h-14 w-14 rounded-lg object-cover" /><span className="line-clamp-1 flex-1">{i.title}</span><span>{formatMoney(i.unitPrice)} × {i.quantity}</span></div>)}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-4 text-[13px]">
          <h2 className="mb-2 text-[15px] font-bold">Shipping address</h2>
          <div className="font-semibold">{o.address.fullName} · {o.address.phone}</div>
          <div className="text-[#555]">{o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ''}<br />{o.address.city}, {o.address.state} {o.address.postalCode}<br />{o.address.country}</div>
          <div className="mt-2 text-muted">{titleCase(o.shippingMethod)} shipping</div>
        </div>
        <div className="card p-4 text-[13px]">
          <h2 className="mb-2 text-[15px] font-bold">Payment</h2>
          <dl className="space-y-1">
            <div className="flex justify-between"><dt>Items subtotal</dt><dd>{formatMoney(o.itemsSubtotal)}</dd></div>
            {o.productSavings > 0 && <div className="flex justify-between text-brand"><dt>You saved</dt><dd>-{formatMoney(o.productSavings)}</dd></div>}
            {o.couponDiscount > 0 && <div className="flex justify-between text-brand"><dt>Coupon {o.couponCode}</dt><dd>-{formatMoney(o.couponDiscount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{o.shippingFee ? formatMoney(o.shippingFee) : 'FREE'}</dd></div>
            {o.tax > 0 && <div className="flex justify-between"><dt>Tax</dt><dd>{formatMoney(o.tax)}</dd></div>}
            <div className="flex justify-between border-t border-line pt-1 text-[15px] font-bold"><dt>Total</dt><dd>{formatMoney(o.total)}</dd></div>
            {o.refundedAmount > 0 && <div className="flex justify-between text-trust"><dt>Refunded</dt><dd>{formatMoney(o.refundedAmount)}</dd></div>}
          </dl>
          <ul className="mt-3 space-y-1 border-t border-line pt-2 text-[12px] text-muted">
            {o.payments.map((p) => <li key={p.id}>{formatDateTime(p.createdAt)} · {titleCase(p.method)}{p.cardLast4 ? ` ${p.cardBrand} •••• ${p.cardLast4}` : ''} · {titleCase(p.status)} {formatMoney(p.amount)}</li>)}
          </ul>
        </div>
      </div>
      {paying && <PayModal order={o} onClose={() => setPaying(false)} />}
      {returning && <ReturnModal order={o} onClose={() => setReturning(false)} />}
      {reviewing && <ReviewModal item={reviewing} onClose={() => setReviewing(null)} />}
    </div>
  );
}
