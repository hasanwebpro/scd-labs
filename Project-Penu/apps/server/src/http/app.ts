import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Container } from '../container';
import { createAccountRouter } from '../modules/account/account.controller';
import { createAdminRouter } from '../modules/admin/admin.controller';
import { createAuthRouter } from '../modules/auth/auth.controller';
import { createCartRouter } from '../modules/cart/cart.controller';
import { createCatalogRouter } from '../modules/catalog/catalog.controller';
import { createOrderRouter } from '../modules/orders/order.controller';
import { createReturnRouter } from '../modules/returns/return.controller';
import { createReviewRouter } from '../modules/reviews/review.controller';
import { createSellerRouter } from '../modules/sellers/seller.controller';
import { createSupportRouter } from '../modules/support/support.controller';
import { createWishlistRouter } from '../modules/wishlist/wishlist.controller';
import { createFollowRouter } from '../modules/follows/follow.controller';
import { createNotificationRouter } from '../modules/notifications/notification.controller';
import { authenticate } from './middleware/auth';
import { requireClientHeader } from './middleware/csrf';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createUploadRouter } from './uploads.controller';

export function createApp(c: Container) {
  const { config, logger } = c;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: { directives: {
      scriptSrc: ["'self'"], objectSrc: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // React sets some styles on the element itself
      imgSrc: ["'self'", 'data:', 'https:'], // sellers may link a picture hosted elsewhere
      upgradeInsecureRequests: null, // the demo runs over http on one computer
    } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  }));
  app.use(cors({ origin: config.CLIENT_ORIGIN.split(','), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (config.NODE_ENV !== 'test') {
    app.use(pinoHttp({
      logger,
      autoLogging: { ignore: (req) => !req.url?.startsWith('/api') },
      serializers: { req: (req) => ({ method: req.method, url: req.url }), res: (res) => ({ statusCode: res.statusCode }) },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
    }));
  }

  const uploadsDir = path.resolve(config.rootDir, config.UPLOAD_DIR);
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));
  app.use('/static', express.static(path.resolve(config.rootDir, 'public'), { maxAge: '7d' }));

  const api = express.Router();
  api.use(requireClientHeader);
  api.use(authenticate(c.auth));
  api.get('/health', (_req, res) => { res.json({ ok: true, time: new Date().toISOString() }); });
  api.use('/auth', createAuthRouter(c.auth, c.passwordResets, { secureCookies: config.COOKIE_SECURE, rateLimit: config.NODE_ENV === 'production' }));
  api.use('/account', createAccountRouter(c.account));
  api.use('/catalog', createCatalogRouter({ catalog: c.catalog, recommendations: c.recommendations, promotions: c.promotions, coupons: c.coupons, sellers: c.sellers }));
  api.use('/stores', createFollowRouter(c.follows));
  api.use('/notifications', createNotificationRouter(c.notifications));
  api.use('/wishlist', createWishlistRouter(c.wishlist));
  api.use('/cart', createCartRouter(c.cart));
  api.use('/orders', createOrderRouter({ checkout: c.checkout, orders: c.orders, payments: c.payments, fulfillment: c.fulfillment }));
  api.use('/reviews', createReviewRouter(c.reviews));
  api.use('/returns', createReturnRouter(c.returns));
  api.use('/support', createSupportRouter(c.support));
  api.use('/seller', createSellerRouter({ sellers: c.sellers, products: c.sellerProducts, orders: c.sellerOrders, fulfillment: c.fulfillment, returns: c.returns }));
  api.use('/admin', createAdminRouter({ admin: c.admin, orders: c.orders, fulfillment: c.fulfillment, products: c.sellerProducts, sellers: c.sellers, coupons: c.coupons, promotions: c.promotions, returns: c.returns, support: c.support, imports: c.imports }));
  api.use('/uploads', createUploadRouter(c.imageStorage));
  api.use(notFoundHandler);
  app.use('/api', api);

  // Production: serve the built React app (single origin) with SPA fallback.
  const webDist = path.resolve(config.rootDir, '..', 'web', 'dist');
  if (config.SERVE_WEB && fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/(api|uploads|static)\/).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }
  app.use(errorHandler(logger));
  return app;
}
