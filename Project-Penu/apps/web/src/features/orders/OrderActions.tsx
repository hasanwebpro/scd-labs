import { RETURN_REASONS, type OrderDTO, type OrderItemDTO } from '@temo/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { orderApi, returnApi, reviewApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { Field, Modal, QuantityStepper, Select, Textarea } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatMoney } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';
import { PaymentMethodForm, initialPayment, toPaymentInput } from '../checkout/PaymentMethodForm';

export function useOrderInvalidation() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['orders'] }), qc.invalidateQueries({ queryKey: ['order'] }), qc.invalidateQueries({ queryKey: ['me'] })]);
}

export function PayModal({ order, onClose }: { order: OrderDTO; onClose: () => void }) {
  const { user } = useAuth();
  const [pay, setPay] = useState(initialPayment);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();
  const invalidate = useOrderInvalidation();
  const m = useMutation({
    mutationFn: (p: Parameters<typeof orderApi.pay>[1]) => orderApi.pay(order.id, p),
    onSuccess: async (r) => {
      await invalidate();
      if (r.payment.status === 'FAILED') toast(`Payment failed: ${r.payment.message}`, 'error'); else { toast('Payment successful'); onClose(); }
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <Modal open onClose={onClose} title={`Pay ${formatMoney(order.total)}`} width="max-w-lg"
      footer={<Button block size="lg" loading={m.isPending} onClick={() => { const r = toPaymentInput(pay); setErrors(r.errors ?? {}); if (r.input) m.mutate(r.input); }}>Pay now</Button>}>
      <PaymentMethodForm value={pay} onChange={setPay} errors={errors} creditBalance={user?.creditBalance ?? 0} total={order.total} />
    </Modal>
  );
}

export function ReviewModal({ item, onClose }: { item: OrderItemDTO; onClose: () => void }) {
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const toast = useToast();
  const invalidate = useOrderInvalidation();
  const m = useMutation({
    mutationFn: () => reviewApi.create({ orderItemId: item.id, rating, body }),
    onSuccess: async () => { await invalidate(); toast('Thanks for your review!'); onClose(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <Modal open onClose={onClose} title="Write a review" footer={<Button block loading={m.isPending} disabled={body.trim().length < 5} onClick={() => m.mutate()}>Submit review</Button>}>
      <div className="flex gap-3"><img src={item.image} alt="" className="h-16 w-16 rounded-lg object-cover" /><div className="text-[13px]"><div className="line-clamp-2">{item.title}</div><div className="text-muted">{item.variantLabel}</div></div></div>
      <div className="my-4 flex justify-center gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((r) => (
          <button key={r} role="radio" aria-checked={rating === r} aria-label={`${r} stars`} onClick={() => setRating(r)}>
            <Star size={34} className={r <= rating ? 'text-ink' : 'text-[#ddd]'} fill="currentColor" strokeWidth={0} />
          </button>
        ))}
      </div>
      <Field label="Your review" hint="Share what you liked or didn't like (5+ characters)"><Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} /></Field>
    </Modal>
  );
}

export function ReturnModal({ order, onClose }: { order: OrderDTO; onClose: () => void }) {
  const eligible = order.items.filter((i) => i.quantity > i.returnedQuantity);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [details, setDetails] = useState('');
  const [dest, setDest] = useState<'ORIGINAL' | 'CREDIT_BALANCE'>('ORIGINAL');
  const toast = useToast();
  const invalidate = useOrderInvalidation();
  const chosen = Object.entries(qty).filter(([, q]) => q > 0).map(([id, q]) => ({ orderItemId: Number(id), quantity: q }));
  const ratio = order.itemsSubtotal ? 1 - order.couponDiscount / order.itemsSubtotal : 1;
  const estimate = chosen.reduce((s, c) => s + Math.round((order.items.find((i) => i.id === c.orderItemId)?.unitPrice ?? 0) * c.quantity * ratio), 0);
  const m = useMutation({
    mutationFn: () => returnApi.create(order.id, { items: chosen, reason, details, refundDestination: dest }),
    onSuccess: async () => { await invalidate(); toast('Return requested. The seller will review it shortly.'); onClose(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <Modal open onClose={onClose} title="Return / refund items" width="max-w-xl" footer={<div className="flex items-center justify-between"><span className="text-[14px]">Estimated refund: <b>{formatMoney(estimate)}</b></span><Button loading={m.isPending} disabled={!chosen.length} onClick={() => m.mutate()}>Submit request</Button></div>}>
      <p className="mb-3 text-[13px] text-muted">Select the items to return. Free returns within 90 days of delivery.</p>
      <div className="space-y-3">
        {eligible.map((i) => (
          <div key={i.id} className={cn('flex items-center gap-3 rounded-xl border p-2', (qty[i.id] ?? 0) > 0 ? 'border-ink' : 'border-line')}>
            <img src={i.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
            <div className="min-w-0 flex-1 text-[13px]"><div className="line-clamp-1">{i.title}</div><div className="text-muted">{i.variantLabel} · {formatMoney(i.unitPrice)} · bought {i.quantity}</div></div>
            <QuantityStepper value={qty[i.id] ?? 0} min={0} max={i.quantity - i.returnedQuantity} onChange={(v) => setQty({ ...qty, [i.id]: v })} />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-3">
        <Field label="Reason"><Select value={reason} onChange={(e) => setReason(e.target.value)}>{RETURN_REASONS.map((r) => <option key={r}>{r}</option>)}</Select></Field>
        <Field label="Details (optional)"><Textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} /></Field>
        {order.paymentMethod === 'CARD' ? (
          <Field label="Refund to">
            <Select value={dest} onChange={(e) => setDest(e.target.value as 'ORIGINAL' | 'CREDIT_BALANCE')}>
              <option value="ORIGINAL">Original payment method (card)</option>
              <option value="CREDIT_BALANCE">Penu credit balance (instant)</option>
            </Select>
          </Field>
        ) : <p className="text-[13px] text-muted">Refunds for this order go to your Penu credit balance.</p>}
      </div>
    </Modal>
  );
}
