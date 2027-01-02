import { z } from 'zod';
import { Router } from 'express';
import {
  ORDER_STATUSES, PRODUCT_STATUSES, RETURN_STATUSES, ROLES, SELLER_STATUSES, TICKET_STATUSES, USER_STATUSES,
  adminOrderStatusSchema, adminProductUpdateSchema, adminSellerUpdateSchema, adminUserUpdateSchema, bannerInputSchema,
  categoryInputSchema, couponInputSchema, flashDealInputSchema, returnDecisionSchema, shipSchema, ticketMessageSchema, ticketStatusSchema,
  type OrderStatus, type ProductStatus, type ReturnStatus, type Role, type SellerStatus, type TicketStatus, type UserStatus, productInputSchema } from '@temo/shared';
import { BusinessRuleError } from '../../core/errors';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireRole } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { CouponService } from '../promotions/coupon.service';
import type { PromotionService } from '../promotions/promotion.service';
import type { OrderService } from '../orders/order.service';
import type { ReturnService } from '../returns/return.service';
import type { SellerProductService } from '../sellers/sellerProduct.service';
import type { FulfillmentService } from '../shipping/fulfillment.service';
import type { SupportService } from '../support/support.service';
import { createImportRouter } from '../imports/import.controller';
import type { ImportService } from '../imports/import.service';
import type { AdminService } from './admin.service';
import type { SellerService } from '../sellers/seller.service';

const pick = <T extends string>(allowed: readonly T[], v: unknown): T | undefined => (allowed as readonly unknown[]).includes(v) ? (v as T) : undefined;
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : undefined);

interface AdminDeps {
  admin: AdminService; orders: OrderService; fulfillment: FulfillmentService; products: SellerProductService; sellers: SellerService; coupons: CouponService;
  promotions: PromotionService; returns: ReturnService; support: SupportService; imports: ImportService;
}

export function createAdminRouter(d: AdminDeps) {
  const r = Router();
  r.use(requireRole('ADMIN'));
  const actor = (req: Parameters<typeof currentUser>[0]) => currentUser(req).id;

  r.get('/stats', async (_req, res) => { res.json(await d.admin.stats()); });

  r.get('/users', async (req, res) => {
    res.json(await d.admin.listUsers({ q: str(req.query.q), role: pick<Role>(ROLES, req.query.role), status: pick<UserStatus>(USER_STATUSES, req.query.status) }, parsePage(req.query)));
  });
  r.patch('/users/:id', async (req, res) => { res.json(await d.admin.updateUser(actor(req), idOf(req.params.id), parse(adminUserUpdateSchema, req.body))); });

  r.get('/sellers', async (req, res) => { res.json(await d.admin.listSellers({ q: str(req.query.q), status: pick<SellerStatus>(SELLER_STATUSES, req.query.status) }, parsePage(req.query))); });
  r.patch('/sellers/:id', async (req, res) => { res.json(await d.admin.updateSellerStatus(actor(req), idOf(req.params.id), parse(adminSellerUpdateSchema, req.body).status)); });

  r.get('/products', async (req, res) => { res.json(await d.products.list(null, { q: str(req.query.q), status: pick<ProductStatus>(PRODUCT_STATUSES, req.query.status) }, parsePage(req.query))); });
  r.get('/products/:id', async (req, res) => { res.json(await d.products.get(null, idOf(req.params.id))); });
  r.post('/products', async (req, res) => {
    const { sellerId } = parse(z.object({ sellerId: z.number().int().positive() }), req.body);
    await d.sellers.assertCanSell(sellerId);
    const created = await d.products.create(sellerId, parse(productInputSchema, req.body));
    await d.admin.record(actor(req), 'PRODUCT_CREATED', 'product', created.id, { sellerId });
    res.status(201).json(created);
  });
  r.put('/products/:id', async (req, res) => {
    const saved = await d.products.update(null, idOf(req.params.id), parse(productInputSchema, req.body));
    await d.admin.record(actor(req), 'PRODUCT_EDITED', 'product', saved.id);
    res.json(saved);
  });
  r.patch('/products/:id', async (req, res) => { await d.admin.setProductStatus(actor(req), idOf(req.params.id), parse(adminProductUpdateSchema, req.body).status); res.status(204).end(); });

  r.post('/categories', async (req, res) => { res.status(201).json(await d.admin.createCategory(actor(req), parse(categoryInputSchema, req.body))); });
  r.put('/categories/:id', async (req, res) => { res.json(await d.admin.updateCategory(actor(req), idOf(req.params.id), parse(categoryInputSchema, req.body))); });

  r.get('/orders', async (req, res) => { res.json(await d.orders.list({ status: pick<OrderStatus>(ORDER_STATUSES, req.query.status), q: str(req.query.q) }, parsePage(req.query))); });
  r.get('/orders/:id', async (req, res) => { res.json(await d.orders.detail(idOf(req.params.id), currentUser(req))); });
  r.post('/orders/:id/status', async (req, res) => {
    const id = idOf(req.params.id);
    const { status } = parse(adminOrderStatusSchema, req.body);
    const order = await d.orders.detail(id, currentUser(req));
    if (status === 'CANCELLED') await d.orders.cancel(id, { id: actor(req), isAdmin: true }, 'Cancelled by Penu support');
    else if (status === 'DELIVERED' && order.status === 'SHIPPED') {
      await d.fulfillment.deliverAll(id);
    } else throw new BusinessRuleError(`Cannot move an order from ${order.status} to ${status}`);
    await d.admin.record(actor(req), `ORDER_${status}`, 'order', id, { from: order.status });
    res.json(await d.orders.detail(id, currentUser(req)));
  });
  r.post('/shipments/:id/ship', async (req, res) => {
    const id = idOf(req.params.id);
    await d.fulfillment.ship(null, id, parse(shipSchema, req.body ?? {}).carrier);
    await d.admin.record(actor(req), 'SHIPMENT_SHIPPED', 'shipment', id);
    res.status(204).end();
  });
  r.post('/shipments/:id/advance', async (req, res) => { res.json({ status: await d.fulfillment.advance(idOf(req.params.id)) }); });

  r.get('/coupons', async (_req, res) => { res.json({ items: await d.coupons.listAll() }); });
  r.post('/coupons', async (req, res) => {
    const c = await d.coupons.create(parse(couponInputSchema, req.body));
    await d.admin.record(actor(req), 'COUPON_CREATED', 'coupon', c.id, { code: c.code });
    res.status(201).json(c);
  });
  r.put('/coupons/:id', async (req, res) => { res.json(await d.coupons.update(idOf(req.params.id), parse(couponInputSchema, req.body))); });
  r.delete('/coupons/:id', async (req, res) => { await d.coupons.remove(idOf(req.params.id)); await d.admin.record(actor(req), 'COUPON_DELETED', 'coupon', idOf(req.params.id)); res.status(204).end(); });

  r.get('/flash-deals', async (_req, res) => { res.json({ items: await d.promotions.listDeals() }); });
  r.post('/flash-deals', async (req, res) => { res.status(201).json(await d.promotions.createDeal(parse(flashDealInputSchema, req.body))); });
  r.put('/flash-deals/:id', async (req, res) => { res.json(await d.promotions.updateDeal(idOf(req.params.id), parse(flashDealInputSchema, req.body))); });
  r.delete('/flash-deals/:id', async (req, res) => { await d.promotions.deleteDeal(idOf(req.params.id)); res.status(204).end(); });

  r.get('/banners', async (_req, res) => { res.json({ items: await d.promotions.listBanners() }); });
  r.post('/banners', async (req, res) => { res.status(201).json(await d.promotions.createBanner(parse(bannerInputSchema, req.body))); });
  r.put('/banners/:id', async (req, res) => { res.json(await d.promotions.updateBanner(idOf(req.params.id), parse(bannerInputSchema, req.body))); });
  r.delete('/banners/:id', async (req, res) => { await d.promotions.deleteBanner(idOf(req.params.id)); res.status(204).end(); });

  r.get('/returns', async (req, res) => { res.json(await d.returns.list({ status: pick<ReturnStatus>(RETURN_STATUSES, req.query.status) }, parsePage(req.query))); });
  r.post('/returns/:id/decision', async (req, res) => {
    const out = await d.returns.decide(idOf(req.params.id), { userId: actor(req), isAdmin: true, sellerId: null }, parse(returnDecisionSchema, req.body));
    await d.admin.record(actor(req), `RETURN_${out.status}`, 'return', out.id);
    res.json(out);
  });

  const staff = (req: Parameters<typeof currentUser>[0]) => ({ id: actor(req), isStaff: true });
  r.get('/tickets', async (req, res) => { res.json(await d.support.list({ status: pick<TicketStatus>(TICKET_STATUSES, req.query.status) }, parsePage(req.query))); });
  r.get('/tickets/:id', async (req, res) => { res.json(await d.support.detail(idOf(req.params.id), staff(req))); });
  r.post('/tickets/:id/messages', async (req, res) => { res.json(await d.support.reply(idOf(req.params.id), staff(req), parse(ticketMessageSchema, req.body).body)); });
  r.patch('/tickets/:id', async (req, res) => { res.json(await d.support.setStatus(idOf(req.params.id), staff(req), parse(ticketStatusSchema, req.body).status)); });

  r.get('/audit-logs', async (req, res) => { res.json(await d.admin.auditLog(parsePage(req.query, 30, 100))); });
  r.use('/import', createImportRouter(d.imports));
  return r;
}
