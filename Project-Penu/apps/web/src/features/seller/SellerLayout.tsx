import { Glyph } from '../../components/ui/Glyph';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';

const LINKS = [
  { to: '/seller', label: 'Dashboard', icon: 'chart-column', end: true }, { to: '/seller/products', label: 'Products', icon: 'tag' },
  { to: '/seller/products/new', label: 'Add product', icon: 'plus' }, { to: '/seller/orders', label: 'Orders & shipping', icon: 'truck' },
  { to: '/seller/returns', label: 'Returns', icon: 'undo-2' }, { to: '/seller/settings', label: 'Store settings', icon: 'settings' },
];

/** Back-office shell shared by the Seller Center pages. */
export function SellerLayout() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-white px-4 shadow-sm">
        <Link to="/seller" className="flex items-center gap-2 font-black"><span className="rounded-lg bg-brand px-2 py-1 text-[16px] uppercase text-white">penu</span>Seller Center</Link>
        <div className="flex items-center gap-4 text-[13px]"><span className="hidden font-semibold sm:inline">{user?.seller?.storeName}</span><Link to="/" className="text-brand hover:underline">Back to shopping</Link></div>
      </header>
      <div className="grid md:grid-cols-[220px_1fr]">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line bg-white p-2 md:sticky md:top-14 md:h-[calc(100vh-56px)] md:flex-col md:border-r md:border-b-0">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => cn('flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[14px] whitespace-nowrap', isActive ? 'bg-brand-soft font-bold text-brand' : 'hover:bg-[#f5f5f5]')}>
              <Glyph name={l.icon} />{l.label}
            </NavLink>
          ))}
        </nav>
        <main className="min-w-0 p-4 md:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
