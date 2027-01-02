import { Lock, RotateCcw, Trash2, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/Feedback';
import { Checkbox, QuantityStepper } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, discountPercent, errorMessage, formatMoney } from '../../lib/utils';
import { Price } from '../catalog/ProductCard';
import { useCart } from './useCart';

export default function CartPage() {
  const { cart, isLoading, error, update, remove, selectAll, isGuest } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState message={errorMessage(error)} />;
  if (!cart || cart.items.length === 0) {
    return <div className="container-x"><EmptyState icon="shopping-cart" title="Your shopping cart is empty" text="Add your favorite items to it." action={<Link to="/"><Button>Start shopping</Button></Link>} /></div>;
  }
  const s = cart.summary;
  const selected = cart.items.filter((i) => i.selected && i.available);
  const allSelected = cart.items.every((i) => i.selected);
  const run = async (p: Promise<unknown>) => { try { await p; } catch (e) { toast(errorMessage(e), 'error'); } };

  return (
    <div className="container-x py-5">
      <h1 className="mb-3 text-[22px] font-extrabold">Shopping cart ({cart.itemCount})</h1>
      <div className="mb-4 flex items-center gap-2 rounded-xl bg-trust-soft px-4 py-2.5 text-[13px] text-trust">
        <Truck size={16} />
        {s.amountToFreeShipping > 0 ? <span>Add <b>{formatMoney(s.amountToFreeShipping)}</b> more to get <b>free standard shipping</b></span> : <span><b>Free shipping</b> unlocked on this order </span>}
        <div className="ml-auto hidden h-1.5 w-40 overflow-hidden rounded-full bg-white sm:block"><div className="h-full bg-trust" style={{ width: `${Math.min(100, (s.itemsSubtotal / Math.max(1, s.freeShippingThreshold)) * 100)}%` }} /></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="card divide-y divide-line">
          {!isGuest && (
            <div className="flex items-center justify-between px-4 py-3">
              <Checkbox round checked={allSelected} onChange={(v) => run(selectAll.mutateAsync(v))} label={<span className="font-semibold">Select all ({cart.items.length})</span>} />
              <button className="text-[13px] text-muted hover:text-danger" onClick={() => run(remove.mutateAsync(cart.items.filter((i) => i.selected).map((i) => i.id)))}>Delete selected</button>
            </div>
          )}
          {cart.items.map((i) => (
            <div key={i.id} className={cn('flex gap-3 p-4', !i.available && 'opacity-60')}>
              {!isGuest && <Checkbox round checked={i.selected} onChange={(v) => run(update.mutateAsync({ id: i.id, selected: v }))} className="self-center" label={<span className="sr-only">Select {i.title}</span>} />}
              <Link to={`/product/${i.slug}`} aria-label={i.title} className="relative shrink-0 overflow-hidden">
                <img src={i.image} alt="" className="h-24 w-24 object-cover sm:h-28 sm:w-28" />
                {i.stock > 0 && i.stock <= 5 && <span className="absolute inset-x-0 bottom-0 bg-black/75 py-0.5 text-center text-[11px] font-bold uppercase text-white">Almost sold out</span>}
                {i.stock > 5 && i.stock < 20 && <span className="absolute inset-x-0 bottom-0 bg-brand py-0.5 text-center text-[11px] font-bold uppercase text-white">Only {i.stock} left</span>}
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/product/${i.slug}`} className="line-clamp-2 text-[14px] hover:underline">{i.title}</Link>
                <div className="mt-1 inline-block rounded bg-[#f5f5f5] px-2 py-0.5 text-[12px] text-[#555]">{i.variantLabel}</div>
                <div className="mt-0.5 text-[12px] text-muted">Sold by {i.sellerName}</div>
                {!i.available && <div className="mt-1 text-[12px] font-semibold text-danger">{i.stock === 0 ? 'Sold out' : `Only ${i.stock} left — reduce quantity`}</div>}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    {i.compareAtPrice && i.compareAtPrice > i.unitPrice && <span className="text-[13px] text-muted line-through">{formatMoney(i.compareAtPrice)}</span>}
                    <Price cents={i.unitPrice} className="text-[18px]" flash={!!i.compareAtPrice && i.compareAtPrice > i.unitPrice} />
                    {i.compareAtPrice && i.compareAtPrice > i.unitPrice && <span className="self-center rounded-[3px] border border-brand px-1 text-[12px] leading-[17px] text-brand">-{discountPercent(i.unitPrice, i.compareAtPrice)}%</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <QuantityStepper value={i.quantity} max={Math.max(1, Math.min(99, i.stock))} onChange={(q) => run(update.mutateAsync({ id: i.id, quantity: q }))} disabled={update.isPending} />
                    <button aria-label="Remove item" className="text-muted hover:text-danger" onClick={() => run(remove.mutateAsync([i.id]))}><Trash2 size={18} /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <aside className="h-fit space-y-3 lg:sticky lg:top-24">
          <div className="card p-4">
            <h2 className="mb-3 text-[17px] font-extrabold">Order summary</h2>
            <dl className="space-y-2 text-[14px]">
              <div className="flex justify-between"><dt>Item(s) total</dt><dd className="tabular-nums text-muted line-through">{formatMoney(s.itemsOriginal)}</dd></div>
              <div className="flex justify-between"><dt>Item(s) discount</dt><dd className="tabular-nums text-brand">-{formatMoney(s.productSavings)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Subtotal</dt><dd className="tabular-nums">{formatMoney(s.itemsSubtotal)}</dd></div>
              <div className="flex justify-between"><dt>Shipping</dt><dd className="tabular-nums">{s.shippingFee ? formatMoney(s.shippingFee) : <span className="text-trust">FREE</span>}</dd></div>
            </dl>
            <div className="my-3 border-t border-line" />
            <div className="flex items-baseline justify-between"><span className="text-[16px] font-bold">Total</span><span className="text-[22px] font-black tabular-nums">{formatMoney(s.total)}</span></div>
            {s.productSavings > 0 && <div className="mt-1 text-right text-[13px] font-semibold text-brand">You save {formatMoney(s.productSavings)}!</div>}
            <Button block size="lg" className="mt-4" disabled={selected.length === 0} onClick={() => navigate(isGuest ? '/login?next=/checkout' : '/checkout')}>Checkout ({selected.reduce((n, i) => n + i.quantity, 0)})</Button>
            <p className="mt-2 text-center text-[12px] text-muted">Apply coupons at checkout</p>
          </div>
          <div className="card space-y-2 p-4 text-[13px]">
            <div className="flex items-center gap-2"><Lock size={15} className="text-trust" />Safe payment options (demo processor)</div>
            <div className="flex items-center gap-2"><RotateCcw size={15} className="text-trust" />Free returns within 90 days</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
