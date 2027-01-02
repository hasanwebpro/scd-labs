import { Glyph } from '../../components/ui/Glyph';
import { NavLink, Outlet } from 'react-router-dom';
import { cn, formatMoney } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';

const LINKS = [
  { to: '/account/orders', label: 'Your orders', icon: 'package' }, { to: '/account/returns', label: 'Returns & refunds', icon: 'undo-2' },
  { to: '/account/notifications', label: 'Notifications', icon: 'bell' }, { to: '/account/coupons', label: 'Coupons & offers', icon: 'ticket' }, { to: '/account/wishlist', label: 'Wishlist', icon: 'heart' },
  { to: '/account/history', label: 'Browsing history', icon: 'clock' }, { to: '/account/profile', label: 'Your profile', icon: 'user' },
  { to: '/account/addresses', label: 'Addresses', icon: 'map-pin' }, { to: '/account/security', label: 'Account security', icon: 'lock' },
  { to: '/support', label: 'Customer support', icon: 'message-circle' },
];

export function AccountLayout() {
  const { user } = useAuth();
  return (
    <div className="container-x grid gap-6 py-5 md:grid-cols-[230px_1fr]">
      <aside className="space-y-3">
        <div className="card p-4">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-brand text-[18px] font-bold text-white">{user?.name[0]}</span><div className="min-w-0"><div className="truncate font-bold">{user?.name}</div><div className="truncate text-[12px] text-muted">{user?.email}</div></div></div>
          <div className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-[13px]">Credit balance <b className="float-right">{formatMoney(user?.creditBalance ?? 0)}</b></div>
        </div>
        <nav className="card no-scrollbar flex overflow-x-auto p-2 md:block">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => cn('flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[14px] whitespace-nowrap', isActive ? 'bg-[#f3f3f3] font-bold' : 'hover:bg-[#f7f7f7]')}>
              <Glyph name={l.icon} />{l.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <section className="min-w-0"><Outlet /></section>
    </div>
  );
}
