import { Router } from 'express';
import { PRODUCT_STATUSES, SHIPMENT_STATUSES, RETURN_STATUSES, priceUpdateSchema, productInputSchema, returnDecisionSchema, sellerApplySchema, shipSchema, stockAdjustSchema, type ProductStatus, type ReturnStatus, type ShipmentStatus } from '@temo/shared';
import { z } from 'zod';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireActiveSeller, requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { FulfillmentService } from '../shipping/fulfillment.service';
import type { ReturnService } from '../returns/return.service';
import type { SellerOrderService } from './sellerOrder.service';
import type { SellerProductService } from './sellerProduct.service';
import type { SellerService } from './seller.service';

const pick = <T extends string>(allowed: readonly T[], v: unknown): T | undefined => (allowed as readonly unknown[]).includes(v) ? (v as T) : undefined;

export function createSellerRouter(d: { sellers: SellerService; products: SellerProductService; orders: SellerOrderService; fulfillment: FulfillmentService; returns: ReturnService }) {
  const r = Router();
  r.use(requireAuth);
  // Application & profile (available to any signed-in user)
  r.get('/me', async (req, res) => { res.json({ seller: await d.sellers.mine(currentUser(req).id) }); });
  r.post('/apply', async (req, res) => { res.status(201).json(await d.sellers.apply(currentUser(req).id, parse(sellerApplySchema, req.body))); });

  // Seller Center (approved sellers only)
  r.use(requireActiveSeller);
  const sid = (req: Parameters<typeof currentUser>[0]) => currentUser(req).sellerId!;
  r.patch('/me', async (req, res) => { res.json(await d.sellers.updateStore(sid(req), parse(sellerApplySchema, req.body))); });
  r.get('/stats', async (req, res) => { res.json(await d.sellers.stats(sid(req))); });

  r.get('/products', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json(await d.products.list(sid(req), { q, status: pick<ProductStatus>(PRODUCT_STATUSES, req.query.status) }, parsePage(req.query, 20, 100)));
  });
  r.get('/products/:id', async (req, res) => { res.json(await d.products.get(sid(req), idOf(req.params.id))); });
  r.post('/products', async (req, res) => { res.status(201).json(await d.products.create(sid(req), parse(productInputSchema, req.body))); });
  r.put('/products/:id', async (req, res) => { res.json(await d.products.update(sid(req), idOf(req.params.id), parse(productInputSchema, req.body))); });
  r.patch('/products/:id/status', async (req, res) => {
    await d.products.setStatus(sid(req), idOf(req.params.id), parse(z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']) }), req.body).status);
    res.status(204).end();
  });
  r.post('/variants/:id/stock', async (req, res) => {
    const b = parse(stockAdjustSchema, req.body);
    res.json({ stock: await d.products.adjustStock(sid(req), idOf(req.params.id), b.delta, b.reason) });
  });
  r.patch('/variants/:id/price', async (req, res) => {
    const b = parse(priceUpdateSchema, req.body);
    await d.products.updatePrice(sid(req), idOf(req.params.id), b.price, b.compareAtPrice);
    res.status(204).end();
  });

  r.get('/orders', async (req, res) => { res.json(await d.orders.list(sid(req), pick<ShipmentStatus>(SHIPMENT_STATUSES, req.query.status), parsePage(req.query, 20, 100))); });
  r.post('/shipments/:id/ship', async (req, res) => { await d.fulfillment.ship(sid(req), idOf(req.params.id), parse(shipSchema, req.body ?? {}).carrier); res.status(204).end(); });
  r.post('/shipments/:id/advance', async (req, res) => { res.json({ status: await d.fulfillment.advance(idOf(req.params.id), sid(req)) }); });

  r.get('/returns', async (req, res) => { res.json(await d.returns.list({ sellerId: sid(req), status: pick<ReturnStatus>(RETURN_STATUSES, req.query.status) }, parsePage(req.query, 20, 100))); });
  r.post('/returns/:id/decision', async (req, res) => {
    const u = currentUser(req);
    res.json(await d.returns.decide(idOf(req.params.id), { userId: u.id, isAdmin: false, sellerId: u.sellerId }, parse(returnDecisionSchema, req.body)));
  });
  return r;
}
