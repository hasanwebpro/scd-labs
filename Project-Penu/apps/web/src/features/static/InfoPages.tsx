import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/Feedback';
import { Button } from '../../components/ui/Button';

const PAGES: Record<string, { title: string; body: string[] }> = {
  returns: { title: 'Return & refund policy', body: ['Most items can be returned free of charge within 90 days of delivery.', 'Start a return from the order page. Once the seller or Penu approves it, the refund is issued immediately to your original card or to your Penu credit balance.', 'Orders paid with cash on delivery or credit balance are refunded to your credit balance.'] },
  shipping: { title: 'Shipping information', body: ['Standard shipping: 7–12 business days, free on orders of $10 or more (otherwise $3.99).', 'Express shipping: 3–6 business days, free on orders of $49 or more (otherwise $12.99).', 'Each seller ships separately, so a multi-seller order can arrive in several packages — every package has its own tracking timeline.', 'Demo note: tracking scans are produced by a simulated carrier.'] },
  safety: { title: 'Safety center', body: ['Penu will never ask for your password by email or chat.', 'Sessions use secure httpOnly cookies and can be revoked by changing your password.', 'Report suspicious listings or messages through Customer Support.'] },
  app: { title: 'Get the Penu app', body: ['Penu is a responsive web app: the same storefront works on phones, tablets and computers, with a bottom tab bar on small screens.', 'To keep it one tap away, open Penu in your phone browser and choose "Add to Home Screen" (iPhone: Share menu; Android: browser menu).', 'Academic note: this project has no App Store or Google Play listing, so the footer shows the app features instead of store download buttons.'] },
  coupons: { title: 'New shopper coupon bundle: terms', body: ['Every new account receives three coupons automatically: $3 off orders over $10 (WELCOME3), $10 off orders over $49 (WELCOME10) and $20 off orders over $99 (WELCOME20).', 'One coupon can be used per order. Each welcome coupon can be used once and applies to the item subtotal before shipping.', 'Coupons appear under Account > Coupons & offers and can be applied at checkout.'] },
  terms: { title: 'Terms of use (academic project)', body: ['Penu is a university software engineering project that replicates a marketplace experience for learning purposes.', 'No real goods are sold and no real payments are taken: card payments go through a demo processor, and shipping updates come from a simulated carrier.', 'Do not enter real card numbers, real addresses you want kept private, or passwords you use elsewhere.'] },
  privacy: { title: 'Privacy policy (academic project)', body: ['Account data (name, email, a bcrypt hash of your password, addresses, orders) is stored in a MySQL database on the machine running Penu.', 'Sessions use an httpOnly cookie holding a random token; only its SHA-256 hash is stored on the server.', 'Nothing about you is sent to third parties. When an administrator imports products, only the search words go to the chosen store. Resetting the database (npm run db:reset) removes all data.'] },
  protection: { title: 'Purchase protection', body: ['Free returns within 90 days.', 'Price adjustment within 30 days — contact support if the price drops.', 'Safe payments: card numbers are validated and never stored; this project uses a demo payment processor so no real money moves.'] },
};

export function InfoPage() {
  const { slug = '' } = useParams();
  const p = PAGES[slug];
  if (!p) return <NotFoundPage />;
  return (
    <div className="container-x max-w-3xl py-8">
      <h1 className="mb-4 text-[26px] font-extrabold">{p.title}</h1>
      <div className="card space-y-3 p-6 text-[15px] leading-relaxed text-[#444]">{p.body.map((b) => <p key={b}>{b}</p>)}</div>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="container-x max-w-3xl py-8">
      <h1 className="mb-4 text-[26px] font-extrabold">About Penu</h1>
      <div className="card space-y-3 p-6 text-[15px] leading-relaxed text-[#444]">
        <p>Penu is an academic replica of a value-focused online marketplace, created for a university software engineering assignment on AI-assisted application replication.</p>
        <p>It reproduces the shopping experience popularised by Temu — dense product discovery, lightning deals, coupon bundles, free shipping and returns — under the assignment name Penu, with an original wordmark and generated artwork.</p>
        <p>Payments and logistics are demo services. Penu is not affiliated with Temu or PDD Holdings.</p>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return <div className="container-x"><EmptyState icon="compass" title="Page not found" text="The page you are looking for doesn't exist or has moved." action={<Link to="/"><Button>Go to homepage</Button></Link>} /></div>;
}
