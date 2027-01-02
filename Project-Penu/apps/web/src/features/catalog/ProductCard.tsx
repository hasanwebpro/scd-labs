import type { ProductCardDTO } from '@temo/shared';
import { Heart, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Stars } from '../../components/ui/Feedback';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatMoney, formatSold } from '../../lib/utils';
import { useCart } from '../cart/useCart';
import { QuickAddModal } from './QuickAddModal';
import { useWishlist } from './useWishlist';

export function Price({ cents, className, flash }: { cents: number; className?: string; flash?: boolean }) {
  const [d, c] = (cents / 100).toFixed(2).split('.');
  return (
    <span className={cn('font-bold tabular-nums', flash ? 'text-brand' : 'text-black', className)}>
      <span className="text-[0.7em]">$</span>{Number(d).toLocaleString()}<span className="text-[0.7em]">.{c}</span>
    </span>
  );
}

/** Outline cart-with-plus icon used on the quick-add pill (drawn here, not copied). */
export const CartPlusIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2.5 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20 8.5" /><circle cx="9.5" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /><path d="M13 5v6M10 8h6" />
  </svg>
);

/** Dense marketplace product tile: square image, one-line title, black price, RRP, sold count, discount box, quick-add pill, black stars, "Only N left" pill when stock is low. */
export function ProductCard({ p, className }: { p: ProductCardDTO; className?: string }) {
  const [quick, setQuick] = useState(false);
  const { add } = useCart();
  const toast = useToast();
  const wish = useWishlist();
  const lowStock = p.stock > 0 && p.stock < 15;
  const flash = !!p.flashDeal?.isActive;

  const quickAdd = async () => {
    if (p.variantCount > 1) return setQuick(true);
    try { await add.mutateAsync({ variantId: p.defaultVariantId, quantity: 1 }); toast('Added to cart'); } catch (e) { toast(errorMessage(e), 'error'); }
  };

  return (
    <div className={cn('group relative flex flex-col', className)}>
      <Link to={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden rounded-lg bg-[#f6f6f6]">
        <img src={p.image} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        {flash && (
          <span className="absolute left-0 top-2 flex items-center gap-0.5 rounded-r-full bg-brand-deep px-2 py-0.5 text-[11px] font-bold text-white"><Zap size={11} fill="currentColor" />Lightning deal</span>
        )}
        {p.stock === 0 && <span className="absolute left-1/2 top-1/2 grid h-[38%] w-[38%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/75 text-[12px] font-medium uppercase text-white">Sold out</span>}
        {lowStock && <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-[12px] text-white">Only {p.stock} left</span>}
      </Link>
      <button aria-label={wish.has(p.id) ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => wish.toggle(p.id)}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100 data-[on=true]:opacity-100" data-on={wish.has(p.id)}>
        <Heart size={16} className={wish.has(p.id) ? 'text-danger' : 'text-ink'} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
      </button>
      <Link to={`/product/${p.slug}`} title={p.title} className="mt-2 truncate text-[14px] leading-5 text-[#555] hover:underline">{p.title}</Link>
      <div className="mt-1 flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1">
          <Price cents={p.price} className="text-[19px] leading-6" flash={flash} />
          {p.compareAtPrice && p.compareAtPrice > p.price && <span className="text-[13px] text-[#888] line-through">{formatMoney(p.compareAtPrice)}</span>}
          <span className="whitespace-nowrap text-[13px] text-[#888]">{formatSold(p.soldCount)} sold</span>
          {p.discountPercent > 0 && <span className="self-center rounded-[3px] border border-brand px-1 text-[12px] leading-[17px] text-brand">-{p.discountPercent}%</span>}
        </div>
        <button aria-label="Add to cart" onClick={quickAdd} disabled={p.stock === 0}
          className="grid h-8 w-[42px] shrink-0 place-items-center rounded-full border border-[#222] text-[#222] transition hover:bg-[#f4f4f4] disabled:opacity-30">
          <CartPlusIcon />
        </button>
      </div>
      <div className="mt-0.5 flex items-center gap-1 text-[13px] text-[#888]">
        {p.reviewCount > 0 ? <><Stars value={p.rating} size={13} /><span>{p.reviewCount.toLocaleString()}</span></> : <span className="text-trust">New arrival</span>}
        {p.freeShipping && <span className="ml-auto text-[12px] text-trust">Free shipping</span>}
      </div>
      {quick && <QuickAddModal slug={p.slug} onClose={() => setQuick(false)} />}
    </div>
  );
}

export function ProductGrid({ items, className }: { items: ProductCardDTO[]; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-x-2.5 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6', className)}>
      {items.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}

export function ProductGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-2.5 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}><div className="skeleton aspect-square" /><div className="skeleton mt-2 h-4 rounded" /><div className="skeleton mt-1 h-4 w-2/3 rounded" /></div>
      ))}
    </div>
  );
}
