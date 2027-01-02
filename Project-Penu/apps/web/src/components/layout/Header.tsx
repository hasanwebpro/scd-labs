import { Glyph } from '../ui/Glyph';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, ChevronRight, CircleUserRound, MessageCircleMore, ShoppingCart, Store, ShieldCheck, Truck, RotateCcw, BadgeDollarSign, Menu, Smartphone, Star, ThumbsUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { catalogApi, notificationApi } from '../../api/endpoints';
import { useAuth } from '../../features/auth/AuthContext';
import { useCart } from '../../features/cart/useCart';
import { cn } from '../../lib/utils';
import { SearchBox } from './SearchBox';

/** The shop's own mark: a tilted price tag with a spark, next to the name. */
export const Logo = ({ light, size = 'md' }: { light?: boolean; size?: 'sm' | 'md' }) => (
  <Link to="/" className={cn('inline-flex shrink-0 items-center gap-1.5 font-black lowercase tracking-tight', light ? 'text-white' : 'text-ink', size === 'sm' ? 'text-[18px]' : 'text-[24px]')} aria-label="Penu home">
    <img src="/favicon.svg" alt="" className={cn(size === 'sm' ? 'h-7 w-7' : 'h-10 w-10', light && 'rounded-[11px] ring-2 ring-white')} />
    <span>penu</span>
  </Link>
);

const TOP_GREEN = 'text-[#a3f08f]';
const TOP_YELLOW = 'text-[#ffeb9c]';

/** Black promise bar above the header: free shipping on the left, a rotating promise in the middle, the app and seller links on the right. */
export function TrustStrip() {
  const rotating = [
    { icon: ShieldCheck, text: 'Delivery guarantee', sub: 'Refund for any issues', to: '/help/protection' },
    { icon: RotateCcw, text: 'Free returns', sub: 'Up to 90 days', to: '/help/returns' },
    { icon: BadgeDollarSign, text: 'Price adjustment', sub: 'Within 30 days', to: '/help/protection' },
  ];
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % rotating.length), 3500); return () => clearInterval(t); }, [rotating.length]);
  const r = rotating[i];
  const Divider = () => <span className="hidden h-7 w-px bg-white/25 md:block" aria-hidden />;
  return (
    <div className="bg-black text-white" data-testid="promise-bar">
      <div className="container-x flex h-11 items-center justify-between gap-4 md:h-[52px]">
        <Link to="/help/shipping" className="flex min-w-0 items-center gap-2.5">
          <Truck size={26} className={cn('shrink-0', TOP_GREEN)} />
          <span className="min-w-0 leading-tight"><span className={cn('flex items-center text-[14px] font-bold md:text-[16px]', TOP_GREEN)}>Free shipping <ChevronRight size={16} /></span><span className={cn('block truncate text-[12px] md:text-[14px]', TOP_GREEN)}>On standard orders $10+</span></span>
        </Link>
        <Divider />
        <Link key={r.text} to={r.to} className="hidden items-center gap-2.5 animate-pop md:flex">
          <r.icon size={26} className={TOP_YELLOW} />
          <span className="leading-tight"><span className={cn('block text-[16px] font-bold', TOP_YELLOW)}>{r.text}</span><span className={cn('block text-[14px]', TOP_YELLOW)}>{r.sub}</span></span>
        </Link>
        <Divider />
        <Link to="/help/app" className="hidden items-center gap-2 lg:flex"><Smartphone size={26} className={TOP_YELLOW} /><span className={cn('text-[16px] font-bold', TOP_YELLOW)}>Get the Penu App</span></Link>
        <Divider />
        <Link to="/seller/apply" className="flex shrink-0 items-center gap-3 rounded-md border border-white/40 py-1 pl-3 pr-1 text-[13px] font-semibold">
          <span className="hidden sm:inline">Sell on Penu</span>
          <span className="flex items-center rounded-full bg-brand px-3 py-1 text-[13px] text-white">Join Now <ChevronRight size={14} /></span>
        </Link>
      </div>
    </div>
  );
}

function CategoriesMenu({ onBrand }: { onBrand?: boolean }) {
  const [open, setOpen] = useState(false);
  const { data } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 300_000 });
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button className={cn('flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-[15px] font-medium', onBrand ? 'hover:bg-white/15' : 'hover:bg-[#f2f2f2]', open && (onBrand ? 'bg-white/15' : 'bg-[#f2f2f2]'))} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Categories <ChevronDown size={16} className={cn('transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 pt-2">
          <div className="grid w-[640px] grid-cols-3 gap-1 rounded-2xl border border-line bg-white p-3 text-ink shadow-2xl">
            {data?.items.map((c) => (
              <Link key={c.id} to={`/category/${c.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-[#f6f6f6]">
                <span className="text-xl"><Glyph name={c.icon} /></span><span className="text-[14px] font-medium">{c.name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AccountMenu({ onBrand }: { onBrand?: boolean }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  if (!user) {
    return (
      <Link to="/login" className={cn('flex items-center gap-2 rounded-full px-2 py-1', onBrand ? 'hover:bg-white/15' : 'hover:bg-[#f2f2f2]')}>
        <CircleUserRound size={24} strokeWidth={1.8} />
        <span className="hidden leading-tight lg:block"><span className={cn('block text-[12px]', onBrand ? 'text-white' : 'text-[#222]')}>Sign in / Register</span><span className="block text-[13px] font-bold">Orders & Account</span></span>
      </Link>
    );
  }
  const links = [
    { to: '/account/orders', label: 'Your orders' }, { to: '/account/notifications', label: 'Notifications' }, { to: '/account/profile', label: 'Your profile' }, { to: '/account/coupons', label: 'Coupons & offers' },
    { to: '/account/wishlist', label: 'Wishlist' }, { to: '/account/history', label: 'Browsing history' }, { to: '/account/addresses', label: 'Addresses' },
    { to: '/account/returns', label: 'Returns & refunds' }, { to: '/support', label: 'Customer support' },
  ];
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button className={cn('flex items-center gap-2 rounded-full px-2 py-1', onBrand ? 'hover:bg-white/15' : 'hover:bg-[#f2f2f2]')} onClick={() => navigate('/account/orders')}>
        <span className={cn('grid h-8 w-8 place-items-center rounded-full text-[14px] font-bold', onBrand ? 'bg-white text-brand' : 'bg-brand text-white')}>{user.name[0]?.toUpperCase()}</span>
        <span className="hidden leading-tight lg:block"><span className={cn('block text-[12px]', onBrand ? 'text-white' : 'text-[#222]')}>Hi, {user.name.split(' ')[0]}</span><span className="block text-[13px] font-bold">Orders & Account</span></span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 pt-2">
          <div className="w-60 rounded-2xl border border-line bg-white py-2 text-ink shadow-2xl">
            {links.map((l) => <Link key={l.to} to={l.to} className="block px-4 py-2 text-[14px] hover:bg-[#f6f6f6]">{l.label}</Link>)}
            <div className="my-1 border-t border-line" />
            {user.seller?.status === 'ACTIVE' ? <Link to="/seller" className="block px-4 py-2 text-[14px] font-semibold text-brand hover:bg-[#f6f6f6]">Seller Center</Link>
              : <Link to="/seller/apply" className="block px-4 py-2 text-[14px] hover:bg-[#f6f6f6]">Sell on Penu</Link>}
            {user.role === 'ADMIN' && <Link to="/admin" className="block px-4 py-2 text-[14px] font-semibold text-brand hover:bg-[#f6f6f6]">Admin dashboard</Link>}
            <button className="block w-full px-4 py-2 text-left text-[14px] hover:bg-[#f6f6f6]" onClick={async () => { await logout(); navigate('/'); }}>Sign out</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Bell with the number of unread notifications, for signed-in shoppers. */
function NotificationBell({ onBrand }: { onBrand?: boolean }) {
  const { user } = useAuth();
  const { data } = useQuery({ queryKey: ['notifications-unread'], queryFn: notificationApi.unread, enabled: !!user, refetchInterval: 60_000 });
  if (!user) return null;
  const unread = data?.unread ?? 0;
  return (
    <Link to="/account/notifications" className={cn('relative grid h-11 w-11 place-items-center rounded-full', onBrand ? 'hover:bg-white/15' : 'hover:bg-[#f2f2f2]')} aria-label={`Notifications, ${unread} unread`}>
      <Bell size={22} strokeWidth={1.8} />
      {unread > 0 && <span className={cn('absolute right-0 top-0.5 min-w-[18px] rounded-full px-1 text-center text-[11px] font-bold leading-[18px]', onBrand ? 'bg-white text-brand' : 'bg-brand text-white')}>{unread > 99 ? '99+' : unread}</span>}
    </Link>
  );
}

/** Header tone of the original site: orange on the home page, white on listing and other pages. */
export const HOME_HEADER_BG = 'bg-[#f0501e]';

export function Header() {
  const { count } = useCart();
  const { pathname } = useLocation();
  const onBrand = pathname === '/';
  const hover = onBrand ? 'hover:bg-white/15' : 'hover:bg-[#f2f2f2]';
  const nav = [
    { to: '/search?sort=best_selling', label: 'Best-Selling Items', icon: ThumbsUp },
    { to: '/search?minRating=4.5&sort=top_rated', label: '5-Star Rated', icon: Star },
    { to: '/search?sort=newest', label: 'New In', icon: null },
  ];
  return (
    <header className={cn('sticky top-0 z-40', onBrand ? cn(HOME_HEADER_BG, 'text-white') : 'border-b border-[#e6e6e6] bg-white text-[#222]')} data-tone={onBrand ? 'brand' : 'light'}>
      <div className="container-x flex flex-wrap items-center gap-x-3 gap-y-2 py-2 md:h-16 md:flex-nowrap md:py-0 lg:gap-x-4">
        <Logo light={onBrand} />
        <nav className="hidden items-center text-[15px] xl:flex">
          {nav.map((n) => (
            <NavLink key={n.label} to={n.to} className={cn('items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-2 font-medium', hover, onBrand ? 'flex' : 'hidden 2xl:flex')}>{n.icon && <n.icon size={16} fill="currentColor" strokeWidth={1.5} />}{n.label}</NavLink>
          ))}
          <CategoriesMenu onBrand={onBrand} />
        </nav>
        <Link to="/categories" className={cn('grid h-10 w-10 place-items-center rounded-full xl:hidden', hover)} aria-label="All categories"><Menu size={22} /></Link>
        <SearchBox onBrand={onBrand} className="order-last w-full md:order-none md:w-auto md:min-w-[180px] md:flex-1" />
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <AccountMenu onBrand={onBrand} />
          <NotificationBell onBrand={onBrand} />
          <Link to="/support" className={cn('hidden items-center gap-1.5 rounded-full px-2 py-1 md:flex', hover)} aria-label="Support"><MessageCircleMore size={22} strokeWidth={1.8} /><span className="hidden text-[14px] font-semibold lg:block">Support</span></Link>
          <Link to="/seller" className={cn('hidden items-center gap-1 rounded-full px-2 py-1 2xl:flex', hover)} aria-label="Seller Center"><Store size={22} strokeWidth={1.8} /></Link>
          <Link to="/cart" className={cn('relative grid h-11 w-11 place-items-center rounded-full', hover)} aria-label={`Cart, ${count} items`}>
            <ShoppingCart size={24} strokeWidth={1.8} />
            {count > 0 && <span className={cn('absolute -right-0.5 top-0.5 min-w-[20px] rounded-full px-1 text-center text-[11px] font-bold leading-5', onBrand ? 'bg-white text-brand' : 'bg-brand text-white')}>{count > 99 ? '99+' : count}</span>}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MobileTabBar() {
  const { count } = useCart();
  const tabs = [
    { to: '/', label: 'Home', icon: 'house' }, { to: '/categories', label: 'Categories', icon: 'folder' }, { to: '/deals', label: 'Deals', icon: 'zap' },
    { to: '/account/orders', label: 'You', icon: 'user' }, { to: '/cart', label: `Cart${count ? ` (${count})` : ''}`, icon: 'shopping-cart' },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => cn('flex flex-col items-center py-1.5 text-[11px]', isActive ? 'font-bold text-brand' : 'text-[#555]')}>
          <span className="text-lg leading-6"><Glyph name={t.icon} /></span>{t.label}
        </NavLink>
      ))}
    </nav>
  );
}
