import { ArrowUp, MessageSquareText, MessagesSquare, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import { cn } from '../../lib/utils';

/** Total of the welcome coupon bundle (WELCOME3 + WELCOME10 + WELCOME20) that the server grants on sign-up. */
export const WELCOME_BUNDLE = 33;
export const POPUP_KEY = 'temo.couponPopup.v1';

const Ticket = ({ big }: { big?: boolean }) => (
  <span className={cn('relative grid place-items-center bg-gradient-to-r from-[#fde2a7] via-[#fff2cf] to-[#fbd78b] font-black text-[#6b2f0c]', big ? 'h-[180px] w-[340px] rounded-lg text-[72px]' : 'h-[44px] w-[78px] shrink-0 rounded-sm text-[22px] sm:h-[52px] sm:w-[102px] sm:text-[28px]')}>
    <span className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white/90" aria-hidden />
    <span className="absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white/90" aria-hidden />
    <span className="flex flex-col items-center leading-none">${WELCOME_BUNDLE}{big && <span className="mt-2 text-[20px] font-normal text-[#8a5a3a]">Coupon bundle</span>}</span>
  </span>
);

/** Peach strip shown to signed-out shoppers above listings: the new-shopper coupon bundle and a sign-in button. */
export function GuestCouponBanner() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  if (user) return null;
  const next = encodeURIComponent(pathname + search);
  return (
    <div className="relative flex items-center gap-3 bg-[#fff5ee] sm:gap-4 px-3 py-3 sm:px-4" data-testid="guest-coupon-banner">
      <Ticket />
      <span className="hidden h-12 w-px bg-[#f3c8a5] sm:block" aria-hidden />
      <span className="flex-1 text-[15px] leading-tight text-[#6b2f0c] sm:text-[22px]"><b className="text-brand">${WELCOME_BUNDLE}</b> amazing coupons</span>
      <Link to={`/register?next=${next}`} className="shrink-0 whitespace-nowrap rounded-full bg-brand px-4 py-2 text-[14px] font-semibold text-white hover:bg-brand-dark sm:px-10 sm:py-2.5 sm:text-[17px]">Sign in to start</Link>
      <Link to="/help/coupons" className="absolute right-0 top-0 bg-[#f2e6dd] px-1.5 text-[12px] text-[#8a7466]">T&amp;C</Link>
    </div>
  );
}

/** One-time welcome pop-up for signed-out shoppers on the home page (dismissal remembered in localStorage). */
export function CouponPopup() {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (loading || user || localStorage.getItem(POPUP_KEY)) return;
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [user, loading]);
  const close = () => { localStorage.setItem(POPUP_KEY, 'dismissed'); setOpen(false); };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 px-4" role="dialog" aria-modal="true" aria-label={`$${WELCOME_BUNDLE} coupon bundle`} onClick={close}>
      <div className="relative flex flex-col items-center animate-pop" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Close" onClick={close} className="absolute -top-14 right-0 grid h-8 w-8 place-items-center rounded-full border-2 border-white text-white"><X size={18} /></button>
        <h2 className="mb-5 text-center text-[26px] font-black italic text-white drop-shadow-[0_2px_6px_rgba(255,120,0,.8)] sm:text-[32px]">${WELCOME_BUNDLE} amazing coupon bundle</h2>
        <div className="rounded-xl bg-white/20 p-2 shadow-[0_0_40px_rgba(255,200,120,.6)]"><Ticket big /></div>
        <Link to="/register" onClick={close} className="mt-6 w-[320px] rounded-full bg-brand py-3 text-center text-[17px] font-bold text-white hover:bg-brand-dark">Sign in to start</Link>
        <p className="mt-2 text-[12px] text-white/80">Three new-shopper coupons: $3, $10 and $20 off.</p>
      </div>
    </div>
  );
}

/** Floating desktop rail on the right edge: messages (support), feedback and back-to-top. */
export function SideRail() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const item = 'flex flex-col items-center gap-0.5 px-2 py-2 text-[11px] text-[#222] hover:text-brand';
  return (
    <div className="fixed bottom-24 right-0 z-30 hidden flex-col rounded-l-lg bg-white shadow-[0_2px_12px_rgba(0,0,0,.12)] md:flex" data-testid="side-rail">
      <Link to="/support" className={item}><MessagesSquare size={20} strokeWidth={1.7} />Messages</Link>
      <Link to="/support?topic=feedback" className={item}><MessageSquareText size={20} strokeWidth={1.7} />Feedback</Link>
      {scrolled && <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={item}><ArrowUp size={20} strokeWidth={1.7} />Top</button>}
    </div>
  );
}
