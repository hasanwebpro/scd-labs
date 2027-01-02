import { Outlet, ScrollRestoration } from 'react-router-dom';
import { Footer } from './Footer';
import { Header, MobileTabBar, TrustStrip } from './Header';
import { SideRail } from './Promos';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <TrustStrip />
      <Header />
      <main className="flex-1 pb-16 md:pb-0"><Outlet /></main>
      <Footer />
      <MobileTabBar />
      <SideRail />
      <ScrollRestoration />
    </div>
  );
}
