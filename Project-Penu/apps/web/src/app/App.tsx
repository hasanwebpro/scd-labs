import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ApiError } from '../api/http';
import { MainLayout } from '../components/layout/MainLayout';
import { PageLoader } from '../components/ui/Feedback';
import { ToastProvider } from '../components/ui/Toast';
import { AuthProvider } from '../features/auth/AuthContext';
import { RequireAuth } from '../features/auth/Guards';
import { AboutPage, InfoPage, NotFoundPage } from '../features/static/InfoPages';

// Route-level code splitting keeps the storefront bundle small; back-office code loads on demand.
const HomePage = lazy(() => import('../features/catalog/HomePage'));
const SearchPage = lazy(() => import('../features/catalog/SearchPage'));
const ProductPage = lazy(() => import('../features/catalog/ProductPage'));
const DealsPage = lazy(() => import('../features/catalog/DealsPage'));
const CategoriesPage = lazy(() => import('../features/catalog/CategoriesPage'));
const CartPage = lazy(() => import('../features/cart/CartPage'));
const CheckoutPage = lazy(() => import('../features/checkout/CheckoutPage'));
const OrderSuccessPage = lazy(() => import('../features/checkout/OrderSuccessPage'));
const OrdersPage = lazy(() => import('../features/orders/OrdersPage'));
const OrderDetailPage = lazy(() => import('../features/orders/OrderDetailPage'));
const ProductEditorPage = lazy(() => import('../features/seller/ProductEditorPage'));
const ImportPage = lazy(() => import('../features/admin/ImportPage'));
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'));
const PromotionsPage = lazy(() => import('../features/admin/PromotionsPage'));
const auth = () => import('../features/auth/AuthPages');
const LoginPage = lazy(() => auth().then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => auth().then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => auth().then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => auth().then((m) => ({ default: m.ResetPasswordPage })));
const AuthLayout = lazy(() => auth().then((m) => ({ default: m.AuthLayout })));
const acct = () => import('../features/account/AccountPages');
const AccountLayout = lazy(() => import('../features/account/AccountLayout').then((m) => ({ default: m.AccountLayout })));
const ProfilePage = lazy(() => acct().then((m) => ({ default: m.ProfilePage })));
const SecurityPage = lazy(() => acct().then((m) => ({ default: m.SecurityPage })));
const AddressesPage = lazy(() => acct().then((m) => ({ default: m.AddressesPage })));
const CouponsPage = lazy(() => acct().then((m) => ({ default: m.CouponsPage })));
const WishlistPage = lazy(() => acct().then((m) => ({ default: m.WishlistPage })));
const HistoryPage = lazy(() => acct().then((m) => ({ default: m.HistoryPage })));
const ReturnsPage = lazy(() => acct().then((m) => ({ default: m.ReturnsPage })));
const sup = () => import('../features/support/SupportPages');
const SupportPage = lazy(() => sup().then((m) => ({ default: m.SupportPage })));
const TicketPage = lazy(() => sup().then((m) => ({ default: m.TicketPage })));
const sel = () => import('../features/seller/SellerPages');
const SellerLayout = lazy(() => import('../features/seller/SellerLayout').then((m) => ({ default: m.SellerLayout })));
const SellerApplyPage = lazy(() => sel().then((m) => ({ default: m.SellerApplyPage })));
const SellerDashboard = lazy(() => sel().then((m) => ({ default: m.SellerDashboard })));
const SellerProductsPage = lazy(() => sel().then((m) => ({ default: m.SellerProductsPage })));
const SellerOrdersPage = lazy(() => sel().then((m) => ({ default: m.SellerOrdersPage })));
const SellerReturnsPage = lazy(() => sel().then((m) => ({ default: m.SellerReturnsPage })));
const SellerSettingsPage = lazy(() => sel().then((m) => ({ default: m.SellerSettingsPage })));
const adm = () => import('../features/admin/AdminPages');
const AdminLayout = lazy(() => import('../features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminDashboard = lazy(() => adm().then((m) => ({ default: m.AdminDashboard })));
const AdminUsers = lazy(() => adm().then((m) => ({ default: m.AdminUsers })));
const AdminSellers = lazy(() => adm().then((m) => ({ default: m.AdminSellers })));
const AdminProducts = lazy(() => adm().then((m) => ({ default: m.AdminProducts })));
const AdminOrders = lazy(() => adm().then((m) => ({ default: m.AdminOrders })));
const AdminReturns = lazy(() => adm().then((m) => ({ default: m.AdminReturns })));
const AdminSupport = lazy(() => adm().then((m) => ({ default: m.AdminSupport })));
const AdminCategories = lazy(() => adm().then((m) => ({ default: m.AdminCategories })));
const AdminAudit = lazy(() => adm().then((m) => ({ default: m.AdminAudit })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<PageLoader />}>{children}</Suspense>;
const authed = (el: ReactNode, opts: { role?: 'ADMIN'; seller?: boolean } = {}) => <RequireAuth {...opts}>{el}</RequireAuth>;

const router = createBrowserRouter([
  {
    element: <S><AuthLayout /></S>,
    children: [
      { path: '/login', element: <S><LoginPage /></S> },
      { path: '/register', element: <S><RegisterPage /></S> },
      { path: '/forgot-password', element: <S><ForgotPasswordPage /></S> },
      { path: '/reset-password', element: <S><ResetPasswordPage /></S> },
    ],
  },
  {
    element: <S><MainLayout /></S>,
    children: [
      { path: '/', element: <S><HomePage /></S> },
      { path: '/search', element: <S><SearchPage /></S> },
      { path: '/category/:slug', element: <S><SearchPage mode="category" /></S> },
      { path: '/store/:slug', element: <S><SearchPage mode="store" /></S> },
      { path: '/categories', element: <S><CategoriesPage /></S> },
      { path: '/deals', element: <S><DealsPage /></S> },
      { path: '/product/:slug', element: <S><ProductPage /></S> },
      { path: '/cart', element: <S><CartPage /></S> },
      { path: '/checkout', element: authed(<S><CheckoutPage /></S>) },
      { path: '/order-success/:id', element: authed(<S><OrderSuccessPage /></S>) },
      { path: '/support', element: <S><SupportPage /></S> },
      { path: '/support/tickets/:id', element: authed(<S><TicketPage /></S>) },
      { path: '/seller/apply', element: <S><SellerApplyPage /></S> },
      { path: '/help/:slug', element: <S><InfoPage /></S> },
      { path: '/about', element: <S><AboutPage /></S> },
      {
        path: '/account',
        element: authed(<S><AccountLayout /></S>),
        children: [
          { index: true, element: <S><OrdersPage /></S> },
          { path: 'orders', element: <S><OrdersPage /></S> },
          { path: 'orders/:id', element: <S><OrderDetailPage /></S> },
          { path: 'profile', element: <S><ProfilePage /></S> },
          { path: 'security', element: <S><SecurityPage /></S> },
          { path: 'addresses', element: <S><AddressesPage /></S> },
          { path: 'coupons', element: <S><CouponsPage /></S> },
          { path: 'wishlist', element: <S><WishlistPage /></S> },
          { path: 'history', element: <S><HistoryPage /></S> },
          { path: 'returns', element: <S><ReturnsPage /></S> },
          { path: 'notifications', element: <S><NotificationsPage /></S> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/seller',
    element: authed(<S><SellerLayout /></S>, { seller: true }),
    children: [
      { index: true, element: <S><SellerDashboard /></S> },
      { path: 'products', element: <S><SellerProductsPage /></S> },
      { path: 'products/new', element: <S><ProductEditorPage /></S> },
      { path: 'products/:id/edit', element: <S><ProductEditorPage /></S> },
      { path: 'orders', element: <S><SellerOrdersPage /></S> },
      { path: 'returns', element: <S><SellerReturnsPage /></S> },
      { path: 'settings', element: <S><SellerSettingsPage /></S> },
    ],
  },
  {
    path: '/admin',
    element: authed(<S><AdminLayout /></S>, { role: 'ADMIN' }),
    children: [
      { index: true, element: <S><AdminDashboard /></S> },
      { path: 'users', element: <S><AdminUsers /></S> },
      { path: 'sellers', element: <S><AdminSellers /></S> },
      { path: 'products', element: <S><AdminProducts /></S> },
      { path: 'products/new', element: <S><ProductEditorPage /></S> },
      { path: 'products/:id/edit', element: <S><ProductEditorPage /></S> },
      { path: 'import', element: <S><ImportPage /></S> },
      { path: 'orders', element: <S><AdminOrders /></S> },
      { path: 'promotions', element: <S><PromotionsPage /></S> },
      { path: 'returns', element: <S><AdminReturns /></S> },
      { path: 'support', element: <S><AdminSupport /></S> },
      { path: 'categories', element: <S><AdminCategories /></S> },
      { path: 'audit', element: <S><AdminAudit /></S> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
