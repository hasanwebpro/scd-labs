import { Router } from 'express';
import { productQuerySchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser, optionalUserId } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { CouponService } from '../promotions/coupon.service';
import type { PromotionService } from '../promotions/promotion.service';
import type { SellerService } from '../sellers/seller.service';
import type { CatalogService } from './catalog.service';
import type { RecommendationService } from './recommendation.service';

/** Public storefront API: home, categories, search, product pages, feeds, stores and coupons. */
export function createCatalogRouter(d: { catalog: CatalogService; recommendations: RecommendationService; promotions: PromotionService; coupons: CouponService; sellers: SellerService }) {
  const r = Router();
  r.get('/home', async (req, res) => { res.json(await d.promotions.home(optionalUserId(req))); });
  r.get('/lightning-deals', async (_req, res) => { res.json(await d.promotions.lightningDeals()); });
  r.get('/categories', async (_req, res) => { res.json({ items: await d.catalog.categoryTree() }); });
  r.get('/products', async (req, res) => { res.json(await d.catalog.search(parse(productQuerySchema, req.query), optionalUserId(req))); });
  r.get('/products/:slug', async (req, res) => { res.json(await d.catalog.productDetail(String(req.params.slug), optionalUserId(req))); });
  r.get('/products/:id/similar', async (req, res) => { res.json({ items: await d.recommendations.similar(idOf(req.params.id)) }); });
  r.get('/search/suggestions', async (req, res) => { res.json({ items: await d.catalog.suggestions(String(req.query.q ?? '').slice(0, 100)) }); });
  r.get('/feed', async (req, res) => {
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const page = parsePage(req.query, 24, 60);
    res.json(await d.recommendations.feed({ userId: optionalUserId(req), categoryIds: category ? await d.catalog.categoryIdsFor(category) : undefined, ...page }));
  });
  r.get('/stores/:slug', async (req, res) => { res.json(await d.sellers.publicStore(String(req.params.slug), optionalUserId(req))); });
  r.get('/recently-viewed', requireAuth, async (req, res) => { res.json({ items: await d.catalog.recentlyViewed(currentUser(req).id) }); });
  r.delete('/recently-viewed', requireAuth, async (req, res) => { await d.catalog.clearRecentlyViewed(currentUser(req).id); res.status(204).end(); });
  r.get('/coupons', async (req, res) => { res.json({ items: await d.coupons.available(optionalUserId(req)) }); });
  r.get('/coupons/mine', requireAuth, async (req, res) => { res.json({ items: await d.coupons.wallet(currentUser(req).id) }); });
  r.post('/coupons/claim', requireAuth, async (req, res) => { res.json(await d.coupons.claim(currentUser(req).id, String(req.body?.code ?? '').toUpperCase().slice(0, 40))); });
  return r;
}
