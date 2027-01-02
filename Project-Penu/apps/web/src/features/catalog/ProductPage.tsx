import { useQuery } from '@tanstack/react-query';
import { BadgeDollarSign, Check, ChevronRight, ExternalLink, Flame, Heart, MessageCircleMore, RotateCcw, ShieldCheck, Store, Truck, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { Countdown, ErrorState, PageLoader, Stars } from '../../components/ui/Feedback';
import { QuantityStepper } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, discountPercent, errorMessage, formatDate, formatMoney, formatSold } from '../../lib/utils';
import { useCart } from '../cart/useCart';
import { Price, ProductGrid } from './ProductCard';
import { ReviewsSection } from './ReviewsSection';
import { useWishlist } from './useWishlist';
import { VariantPicker, defaultSelection, findVariant } from './VariantPicker';

export default function ProductPage() {
  const { slug = '' } = useParams();
  const q = useQuery({ queryKey: ['product', slug], queryFn: () => catalogApi.product(slug) });
  const p = q.data;
  const similar = useQuery({ queryKey: ['similar', p?.id], queryFn: () => catalogApi.similar(p!.id), enabled: !!p });
  const [img, setImg] = useState(0);
  const [sel, setSel] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  const wish = useWishlist();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => { if (p) { setSel(defaultSelection(p)); setImg(0); setQty(1); } }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useMemo(() => (p ? findVariant(p, sel) : undefined), [p, sel]);

  if (q.isError) return <div className="container-x"><ErrorState message={errorMessage(q.error)} /></div>;
  if (!p) return <PageLoader />;

  const price = v?.effectivePrice ?? p.price;
  const compareAt = v ? (v.flashDeal ? Math.max(v.compareAtPrice ?? 0, v.price) : v.compareAtPrice) : p.compareAtPrice;
  const off = discountPercent(price, compareAt);
  const deal = v?.flashDeal?.isActive ? v.flashDeal : null;
  const now = Date.now();
  const etaFrom = formatDate(new Date(now + 7 * 86_400_000).toISOString(), { month: 'short', day: 'numeric' });
  const etaTo = formatDate(new Date(now + 12 * 86_400_000).toISOString(), { month: 'short', day: 'numeric' });

  const addToCart = async (buyNow = false) => {
    if (!v) return toast('Please select options', 'error');
    try {
      await add.mutateAsync({ variantId: v.id, quantity: qty });
      if (buyNow) navigate('/cart'); else toast('Added to cart');
    } catch (e) { toast(errorMessage(e), 'error'); }
  };

  return (
    <div className="container-x py-4">
      <nav className="mb-3 flex items-center gap-1 text-[12px] text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:underline">Home</Link><ChevronRight size={12} />
        <Link to={`/category/${p.category.slug}`} className="hover:underline">{p.category.name}</Link><ChevronRight size={12} />
        <span className="truncate">{p.title}</span>
      </nav>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex gap-3 lg:sticky lg:top-24 lg:self-start">
          <div className="no-scrollbar hidden max-h-[560px] w-[72px] flex-col gap-2 overflow-y-auto sm:flex">
            {p.images.map((src, i) => (
              <button key={src} onMouseEnter={() => setImg(i)} onClick={() => setImg(i)} className={cn('aspect-square overflow-hidden rounded-lg border-2', i === img ? 'border-ink' : 'border-transparent')}>
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          <div className="relative aspect-square flex-1 overflow-hidden rounded-2xl bg-[#f6f6f6]">
            <img src={p.images[img]} alt={p.title} className="h-full w-full object-cover" />
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 sm:hidden">{p.images.map((_, i) => <button key={i} aria-label={`Image ${i + 1}`} onClick={() => setImg(i)} className={cn('h-1.5 rounded-full bg-ink/70', i === img ? 'w-5' : 'w-1.5 opacity-40')} />)}</div>
          </div>
        </div>

        <div>
          <h1 className="text-[18px] font-semibold leading-snug">{p.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px]">
            <a href="#reviews" className="flex items-center gap-1 hover:underline"><span className="font-semibold">{p.rating.toFixed(1)}</span><Stars value={p.rating} size={14} /><span className="text-muted">({p.reviewCount})</span></a>
            <span className="text-muted">|</span><span>{formatSold(p.soldCount)} sold</span>
            <span className="text-muted">|</span>
            <Link to={`/store/${p.seller.slug}`} className="flex items-center gap-1 font-semibold hover:underline"><Store size={14} />{p.seller.storeName}</Link>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            {deal && <span className="flex items-center gap-0.5 self-center rounded-sm bg-brand px-1.5 py-0.5 text-[12px] font-bold italic text-white"><Zap size={12} fill="currentColor" />Lightning deal</span>}
            <Price cents={price} className="text-[32px] leading-none" flash={!!deal} />
            {compareAt && compareAt > price && <span className="text-[15px] text-muted line-through">{formatMoney(compareAt)}</span>}
            {off > 0 && <span className="self-center rounded-[3px] border border-brand px-1 text-[13px] leading-[18px] text-brand">-{off}%</span>}
          </div>
          {/* Peach promise strip with the deal countdown, as on the original product page. */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-[#fff4ec] px-3 py-2 text-[14px]" data-testid="pdp-promise-strip">
            <span className="flex items-center gap-1.5 text-trust"><Check size={16} strokeWidth={3} />{p.freeShipping ? 'Free shipping on orders $10+' : 'Standard shipping $3.99'}</span>
            {deal && <span className="flex items-center gap-2 text-[13px]">Ends in <Countdown to={deal.endsAt} /></span>}
          </div>
          {deal && <div className="mt-1 text-[13px] text-brand">Only {deal.quantityLimit - deal.soldCount} left at this price</div>}

          <div className="mt-5"><VariantPicker product={p} selection={sel} onChange={(s) => { setSel(s); setQty(1); }} /></div>

          <div className="mt-5 flex items-center gap-3">
            <span className="font-semibold">Qty</span>
            <QuantityStepper value={qty} max={Math.max(1, Math.min(99, v?.stock ?? 1))} onChange={setQty} disabled={!v || v.stock === 0} />
            {v && v.stock > 0 && v.stock < 20 && <span className="text-[13px] font-semibold text-brand-deep">Almost sold out — {v.stock} left</span>}
            {v && v.stock === 0 && <span className="text-[13px] font-semibold text-danger">This option is sold out</span>}
          </div>

          <div className="mt-5 flex gap-3">
            <Button size="lg" className="flex-1 text-[17px]" loading={add.isPending} disabled={!v || v.stock === 0} onClick={() => addToCart(false)}>{off > 0 ? `-${off}% now! Add to cart` : 'Add to cart'}</Button>
            <Link to={`/support?subject=${encodeURIComponent(`Question about ${p.title.slice(0, 60)}`)}`} className="flex w-14 shrink-0 flex-col items-center justify-center text-[12px] text-[#333] hover:text-brand" aria-label="Message about this item"><MessageCircleMore size={24} strokeWidth={1.6} />Message</Link>
            <button aria-label={wish.has(p.id) ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => wish.toggle(p.id)} className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[#cfcfcf] hover:border-ink">
              <Heart size={20} className={wish.has(p.id) ? 'text-danger' : ''} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
            </button>
          </div>

          {p.soldCount > 0 && <div className="mt-3 flex items-center gap-1.5 text-[13px]"><Flame size={15} className="text-brand" /><span className="text-brand">In demand!</span> {formatSold(p.soldCount)} sold so far</div>}

          <h2 className="mt-6 text-[16px] font-bold">Shipping &amp; Return</h2>
          <div className="mt-2 divide-y divide-line rounded-xl border border-line text-[13px]">
            <div className="flex gap-3 p-3"><Truck size={18} className="shrink-0 text-trust" /><div><div className="font-semibold text-trust">{p.freeShipping ? 'Free shipping on orders $10+' : 'Standard shipping $3.99'}</div><div className="text-muted">Delivery: {etaFrom} – {etaTo}. Every parcel has its own tracking timeline.</div></div></div>
            <div className="flex gap-3 p-3"><RotateCcw size={18} className="shrink-0 text-trust" /><div><div className="font-semibold">Free returns within 90 days</div><div className="text-muted">Refund to your original payment or instantly to credit balance.</div></div></div>
            <div className="flex gap-3 p-3"><BadgeDollarSign size={18} className="shrink-0 text-trust" /><div><div className="font-semibold">Price adjustment within 30 days</div><div className="text-muted">If the price drops, contact support for a credit.</div></div></div>
            <div className="flex gap-3 p-3"><ShieldCheck size={18} className="shrink-0 text-trust" /><div><div className="font-semibold">Safe payments · Secure privacy</div><div className="text-muted">Demo payment processor — no real charges are made.</div></div></div>
          </div>

          {p.source && (
            <p className="mt-4 flex flex-wrap items-center gap-x-1.5 rounded-xl bg-[#f6f6f6] p-3 text-[13px]" data-testid="import-source">
              <span>Imported from <b>{p.source.name}</b>, sold and delivered by Penu.</span>
              {p.source.isSample ? <span className="text-muted">Sample item for the demo.</span>
                : <a href={p.source.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 underline">See the original<ExternalLink size={12} aria-hidden /></a>}
            </p>
          )}

          <Link to={`/store/${p.seller.slug}`} className="mt-4 flex items-center gap-3 rounded-xl border border-line p-3 hover:border-ink">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-brand text-[18px] font-black text-white">{p.seller.storeName[0]}</span>
            <div className="flex-1"><div className="font-bold">{p.seller.storeName}</div><div className="text-[12px] text-muted">★ {p.seller.rating.toFixed(1)} · {p.seller.followers.toLocaleString()} followers</div></div>
            <span className="rounded-full border border-ink px-3 py-1 text-[13px] font-semibold">Visit store</span>
          </Link>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="mb-3 text-[20px] font-extrabold">Item details</h2>
        <div className="card whitespace-pre-line p-5 text-[14px] leading-relaxed text-[#444]">{p.description}</div>
        {p.tags.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{p.tags.map((t) => <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="rounded-full bg-[#f5f5f5] px-3 py-1 text-[12px] hover:bg-[#eaeaea]">#{t}</Link>)}</div>}
      </section>
      <div className="mt-10"><ReviewsSection product={p} /></div>
      {similar.data && similar.data.items.length > 0 && (
        <section className="mt-12"><h2 className="mb-4 text-[20px] font-extrabold">Explore similar items</h2><ProductGrid items={similar.data.items} /></section>
      )}
    </div>
  );
}
