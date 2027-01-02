import { BellRing, Package, ShieldCheck, Smartphone, Tag, TicketPercent, TrendingDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from './Header';

const COLS = [
  { title: 'Company info', links: [['About Penu', '/about'], ['Affiliate & Influencer Program', '/about'], ['Contact us', '/support'], ['Careers', '/about'], ['Press', '/about']] },
  { title: 'Customer service', links: [['Return and refund policy', '/help/returns'], ['Shipping info', '/help/shipping'], ['Coupon terms', '/help/coupons'], ['Report suspicious activity', '/support']] },
  { title: 'Help', links: [['Support center & FAQ', '/support'], ['Safety center', '/help/safety'], ['Penu purchase protection', '/help/protection'], ['Partner with Penu', '/seller/apply']] },
] as const;

const APP_FEATURES = [
  { icon: TrendingDown, label: 'Price-drop alerts' }, { icon: Package, label: 'Track orders any time' },
  { icon: ShieldCheck, label: 'Faster & more secure checkout' }, { icon: BellRing, label: 'Order & refund updates' },
  { icon: Tag, label: 'Exclusive offers' }, { icon: TicketPercent, label: 'New items from stores you follow' },
];

/** Payment methods this build really accepts at checkout (demo card brands, Penu credit, cash on delivery). */
const ACCEPTS = ['VISA', 'Mastercard', 'AMEX', 'Discover', 'Penu credit', 'Cash on delivery'];

export function Footer() {
  return (
    <footer className="mt-16 bg-[#222] pb-20 text-[#ccc] md:pb-0">
      <div className="container-x grid gap-8 pb-8 pt-10 md:grid-cols-2 lg:grid-cols-[1fr_0.9fr_0.8fr_minmax(300px,1fr)]">
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="mb-4 text-[15px] font-bold text-white">{c.title}</div>
            <ul className="space-y-3 text-[14px]">
              {c.links.map(([label, to]) => <li key={label}><Link to={to} className="hover:text-white hover:underline">{label}</Link></li>)}
            </ul>
          </div>
        ))}
        <div className="space-y-6">
          <Link to="/seller/apply" className="block rounded-lg border-2 border-[#555] bg-gradient-to-r from-[#2c2c2c] to-[#3a3a3a] p-3 hover:border-[#888]">
            <div className="text-[15px] font-bold leading-snug text-white">Start Selling to Millions of Buyers on Penu</div>
            <span className="mt-2 inline-block rounded-full bg-brand px-3 py-1 text-[13px] font-semibold text-white">Start a Selling Account</span>
          </Link>
          <div>
            <div className="mb-2 text-[15px] font-bold text-white">Use Penu on your phone</div>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
              {APP_FEATURES.map(({ icon: I, label }) => <li key={label} className="flex items-center gap-1.5 truncate"><I size={14} className="shrink-0 text-white" />{label}</li>)}
            </ul>
            <Link to="/help/app" className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#aaa] px-4 py-2 text-[13px] font-semibold text-white hover:border-white">
              <Smartphone size={18} />Add Penu to your home screen
            </Link>
          </div>
        </div>
      </div>
      <div className="container-x grid gap-6 pb-6 md:grid-cols-2">
        <div>
          <div className="mb-3"><Logo light /></div>
          <div className="mb-2 text-[15px] font-bold text-white">Security</div>
          <p className="max-w-md text-[13px] leading-relaxed">Passwords are hashed with bcrypt, sessions use httpOnly cookies, and card numbers are checked and never stored. Payments are processed by a demo gateway, so no real money moves.</p>
        </div>
        <div>
          <div className="mb-3 text-[15px] font-bold text-white">We accept</div>
          <div className="flex flex-wrap gap-2">
            {ACCEPTS.map((p) => <span key={p} className="rounded-[4px] bg-white px-2 py-1 text-[12px] font-bold text-ink">{p}</span>)}
          </div>
        </div>
      </div>
      <div className="container-x flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-white/10 py-5 text-[12px] text-[#999]">
        <span>© 2025–{new Date().getFullYear()} Penu (academic project). Not affiliated with Temu or PDD Holdings.</span>
        <Link to="/help/terms" className="underline hover:text-white">Terms of use</Link>
        <Link to="/help/privacy" className="underline hover:text-white">Privacy policy</Link>
        <Link to="/about" className="underline hover:text-white">About this project</Link>
      </div>
    </footer>
  );
}
