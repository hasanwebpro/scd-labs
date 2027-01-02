import { Glyph } from '../../components/ui/Glyph';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronLeft, ChevronRight, ChevronRightIcon, Clock3, Lock, ShieldCheck, Truck, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { ErrorState, Skeleton } from '../../components/ui/Feedback';
import { Tabs } from '../../components/ui/Feedback';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatMoney, useCountdown } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';
import { InfiniteFeed } from './InfiniteFeed';
import { Price } from './ProductCard';
import type { BannerDTO, CouponDTO, ProductCardDTO } from '@temo/shared';
import { CouponPopup, GuestCouponBanner } from '../../components/layout/Promos';

function HeroCarousel({ banners }: { banners: BannerDTO[] }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % Math.max(1, banners.length)), 5000); return () => clearInterval(t); }, [banners.length]);
  if (!banners.length) return null;
  const b = banners[i];
  return (
    <div className="relative overflow-hidden rounded-2xl">
      <Link to={b.link} className="flex h-[180px] items-center justify-between px-6 text-white sm:h-[260px] sm:px-12" style={{ background: b.background }}>
        <div className="max-w-[60%]">
          <div className="text-[28px] font-black leading-tight drop-shadow sm:text-[48px]">{b.title}</div>
          {b.subtitle && <p className="mt-2 hidden text-[13px] opacity-95 sm:block sm:text-[17px]">{b.subtitle}</p>}
          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-white px-5 py-2 text-[14px] font-bold text-ink">{b.ctaLabel} <ChevronRightIcon size={16} /></span>
        </div>
        <div className="select-none text-[90px] drop-shadow-xl sm:text-[170px]"><Glyph name={b.emoji ?? 'shopping-bag'} size="1em" /></div>
      </Link>
      {banners.length > 1 && (
        <>
          <button aria-label="Previous banner" onClick={() => setI((x) => (x - 1 + banners.length) % banners.length)} className="absolute left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-white hover:bg-black/50 sm:grid"><ChevronLeft /></button>
          <button aria-label="Next banner" onClick={() => setI((x) => (x + 1) % banners.length)} className="absolute right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-white hover:bg-black/50 sm:grid"><ChevronRight /></button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((x, k) => <button key={x.id} aria-label={`Banner ${k + 1}`} onClick={() => setI(k)} className={cn('h-1.5 rounded-full bg-white transition-all', k === i ? 'w-6' : 'w-1.5 opacity-60')} />)}
          </div>
        </>
      )}
    </div>
  );
}

/** Green trust panel under the home header: why shop here, plus a standing scam warning. */
function WhyChooseBar() {
  return (
    <section className="overflow-hidden rounded-lg border border-trust" data-testid="why-choose">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-1 bg-trust px-4 py-2.5 text-[15px] text-white">
        <span className="flex items-center gap-2 font-bold"><ShieldCheck size={18} fill="currentColor" className="text-white [&>path:last-child]:text-trust" />Why choose Penu?</span>
        <span className="ml-auto hidden items-center gap-1.5 md:flex"><Lock size={16} />Secure privacy</span>
        <span className="hidden items-center gap-1.5 md:flex"><ShieldCheck size={16} />Safe payments</span>
        <Link to="/help/protection" className="hidden items-center gap-1.5 hover:underline md:flex"><Truck size={16} />Delivery guarantee<ChevronRight size={16} /></Link>
      </div>
      <Link to="/help/safety" className="flex items-center gap-2 bg-white px-4 py-2 text-[14px] text-trust hover:bg-trust-soft">
        <Bell size={16} fill="currentColor" className="shrink-0" />
        <span className="truncate">Security reminder: Please be wary of scam messages and links. Penu won&apos;t ask for extra fees via SMS or email.</span>
        <span className="ml-auto flex shrink-0 items-center font-medium">View<ChevronRight size={16} /></span>
      </Link>
    </section>
  );
}

function DealTimer({ endsAt, claimed }: { endsAt: string; claimed: number }) {
  const c = useCountdown(endsAt);
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="relative h-[3px] flex-1 rounded-full bg-[#e5e5e5]">
        <div className="absolute inset-y-0 left-0 rounded-full bg-black" style={{ width: `${claimed}%` }} />
        <Clock3 size={14} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white text-black" style={{ left: `${claimed}%` }} strokeWidth={2.5} />
      </div>
      <span className="text-[13px] font-semibold tabular-nums">{String(c.days).padStart(2, '0')}:{c.hh}:{c.mm}:{c.ss}</span>
    </div>
  );
}

/** Lightning deals row: orange title, deal tiles with orange price, claimed bar and a per-deal countdown. */
function LightningDeals({ items }: { items: ProductCardDTO[] }) {
  return (
    <section data-testid="lightning-deals">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-1 text-[26px] font-black uppercase tracking-tight text-brand"><Zap size={24} fill="currentColor" />Lightning deals</h2>
        <Link to="/deals" className="flex items-center text-[15px] font-semibold hover:underline">Limited-time offers<ChevronRight size={18} /></Link>
      </div>
      <div className="no-scrollbar -mx-1 flex gap-[18px] overflow-x-auto px-1 pb-1">
        {items.map((p) => {
          const deal = p.flashDeal;
          const left = deal ? deal.quantityLimit - deal.soldCount : p.stock;
          const claimed = deal ? Math.min(100, Math.round((deal.soldCount / Math.max(1, deal.quantityLimit)) * 100)) : 0;
          return (
            <Link key={p.id} to={`/product/${p.slug}`} className="group w-[170px] shrink-0 sm:w-[200px] xl:w-[calc((100%-90px)/6)]">
              <div className="relative aspect-square overflow-hidden bg-[#f6f6f6]">
                <img src={p.image} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                {left > 0 && left <= 30 && <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-[13px] text-white">Only {left} left</span>}
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <Price cents={p.price} className="text-[19px]" flash />
                {p.compareAtPrice && p.compareAtPrice > p.price && <span className="text-[13px] text-[#888] line-through">{formatMoney(p.compareAtPrice)}</span>}
              </div>
              {deal && <DealTimer endsAt={deal.endsAt} claimed={claimed} />}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function CouponStrip({ coupons }: { coupons: CouponDTO[] }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const claim = useMutation({
    mutationFn: catalogApi.claimCoupon,
    onSuccess: (c) => { toast(`Coupon ${c.code} added to your account`); qc.invalidateQueries({ queryKey: ['home'] }); qc.invalidateQueries({ queryKey: ['my-coupons'] }); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  if (!coupons.length) return null;
  const label = (c: CouponDTO) => (c.type === 'PERCENT' ? `${c.value}% OFF` : c.type === 'FIXED' ? `${formatMoney(c.value)} OFF` : 'FREE SHIPPING');
  return (
    <section className="rounded-2xl bg-gradient-to-r from-[#fff1e6] to-[#ffe2cc] p-4">
      <div className="mb-3 flex items-center justify-between"><h2 className="text-[18px] font-extrabold">Coupons for you</h2><Link to="/account/coupons" className="text-[13px] font-semibold text-[#555] hover:underline">My coupons ›</Link></div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto">
        {coupons.map((c) => (
          <div key={c.id} className="relative flex w-[230px] shrink-0 overflow-hidden rounded-xl bg-white shadow-sm">
            <div className="flex w-[92px] flex-col items-center justify-center bg-brand px-2 text-center text-white">
              <div className="text-[17px] font-black leading-tight">{label(c)}</div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-2.5">
              <div className="text-[12px] leading-snug text-[#555]">{c.minSpend ? `Orders ${formatMoney(c.minSpend)}+` : 'No minimum spend'}<div className="font-mono text-[11px] text-muted">{c.code}</div></div>
              <button disabled={c.claimed || claim.isPending} onClick={() => (user ? claim.mutate(c.code) : navigate('/login?next=/'))}
                className={cn('mt-1 self-start rounded-full px-3 py-1 text-[12px] font-bold', c.claimed ? 'bg-[#f2f2f2] text-muted' : 'bg-ink text-white hover:bg-black')}>
                {c.claimed ? 'Claimed' : 'Claim'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const home = useQuery({ queryKey: ['home'], queryFn: catalogApi.home });
  const [tab, setTab] = useState('all');
  if (home.isError) return <div className="container-x"><ErrorState message={errorMessage(home.error)} onRetry={() => home.refetch()} /></div>;
  const d = home.data;
  return (
    <div className="container-x space-y-6 py-4">
      <CouponPopup />
      <WhyChooseBar />
      <GuestCouponBanner />
      {d ? <HeroCarousel banners={d.banners} /> : <Skeleton className="h-[260px] rounded-2xl" />}

      <section className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {(d?.categories ?? []).map((c) => (
          <Link key={c.id} to={`/category/${c.slug}`} className="flex w-[84px] shrink-0 flex-col items-center gap-1.5 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-[#f5f5f5] text-[30px] transition hover:bg-brand-soft"><Glyph name={c.icon} /></span>
            <span className="line-clamp-2 text-[12px] leading-tight text-[#444]">{c.name}</span>
          </Link>
        ))}
      </section>

      {d && d.flashDeals.items.length > 0 && <LightningDeals items={d.flashDeals.items} />}

      {d && <CouponStrip coupons={d.coupons} />}

      <section>
        <h2 className="mb-1 text-center text-[22px] font-extrabold">Explore your interests</h2>
        <Tabs className="mb-4 justify-center" value={tab} onChange={setTab}
          tabs={[{ value: 'all', label: 'All' }, ...(d?.categories ?? []).slice(0, 12).map((c) => ({ value: c.slug, label: c.name }))]} />
        <InfiniteFeed key={tab} category={tab === 'all' ? undefined : tab} />
      </section>
    </div>
  );
}
