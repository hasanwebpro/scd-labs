import { Download, ExternalLink, FolderTree, LayoutDashboard, LifeBuoy, type LucideIcon, Package, ReceiptText, RotateCcw, ScrollText, Store, Ticket, Users } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const GROUPS: { title: string; links: NavItem[] }[] = [
  { title: 'Dashboard', links: [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }] },
  { title: 'Commerce', links: [
    { to: '/admin/orders', label: 'Orders', icon: ReceiptText }, { to: '/admin/products', label: 'Products', icon: Package },
    { to: '/admin/import', label: 'Import products', icon: Download },
    { to: '/admin/categories', label: 'Categories', icon: FolderTree }, { to: '/admin/promotions', label: 'Promotions', icon: Ticket },
    { to: '/admin/returns', label: 'Returns', icon: RotateCcw },
  ] },
  { title: 'People', links: [
    { to: '/admin/users', label: 'Users', icon: Users }, { to: '/admin/sellers', label: 'Sellers', icon: Store },
    { to: '/admin/support', label: 'Support tickets', icon: LifeBuoy },
  ] },
  { title: 'System', links: [{ to: '/admin/audit', label: 'Audit log', icon: ScrollText }] },
];

const ALL_LINKS = GROUPS.flatMap((g) => g.links);

export function AdminLayout() {
  const { pathname } = useLocation();
  const current = [...ALL_LINKS].reverse().find((l) => pathname === l.to || (!l.end && pathname.startsWith(`${l.to}/`)));
  return (
    <div className="min-h-screen bg-[#f5f6f8] md:grid md:grid-cols-[240px_1fr]">
      <aside className="flex flex-col bg-[#0f172a] text-[#cbd5e1] md:sticky md:top-0 md:h-screen">
        <Link to="/admin" className="flex h-16 shrink-0 items-center gap-2.5 px-5 text-white">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span className="text-[17px] font-extrabold tracking-tight">penu</span>
          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">Admin</span>
        </Link>
        <nav aria-label="Admin sections" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:gap-0 md:overflow-y-auto">
          {GROUPS.map((group) => (
            <div key={group.title} className="contents md:mb-4 md:block">
              <div className="hidden px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7c8ba1] md:block">{group.title}</div>
              {group.links.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-[14px] transition-colors', isActive ? 'bg-brand font-semibold text-white shadow-sm' : 'hover:bg-white/10 hover:text-white')}>
                  <Icon size={18} aria-hidden />{label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#e5e7eb] bg-white/90 px-4 backdrop-blur md:px-8">
          <div className="text-[14px] text-[#64748b]">Admin <span className="mx-1.5">/</span><span className="font-semibold text-[#0f172a]">{current?.label}</span></div>
          <Link to="/" className="flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-[13px] font-medium text-[#0f172a] hover:bg-[#f8fafc]">View storefront<ExternalLink size={14} aria-hidden /></Link>
        </header>
        <main className="min-w-0 p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
