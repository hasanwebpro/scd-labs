import { Router } from 'express';
import { checkoutQuoteSchema, paymentSchema, placeOrderSchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { CheckoutService } from '../checkout/checkout.service';
import type { FulfillmentService } from '../shipping/fulfillment.service';
import type { OrderService } from './order.service';
import type { PaymentService } from './payment.service';

export function createOrderRouter(deps: { checkout: CheckoutService; orders: OrderService; payments: PaymentService; fulfillment: FulfillmentService }) {
  const r = Router();
  r.use(requireAuth);
  r.post('/quote', async (req, res) => {
    const q = parse(checkoutQuoteSchema, req.body);
    res.json(await deps.checkout.quote(currentUser(req).id, q.shippingMethod, q.couponCode));
  });
  r.post('/', async (req, res) => {
    const result = await deps.checkout.placeOrder(currentUser(req).id, parse(placeOrderSchema, req.body));
    res.status(201).json(result);
  });
  r.get('/', async (req, res) => {
    const tab = typeof req.query.tab === 'string' ? req.query.tab : undefined;
    const q = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim().slice(0, 80) : undefined;
    res.json(await deps.orders.listForUser(currentUser(req).id, tab, q, parsePage(req.query, 10, 50)));
  });
  r.get('/:id', async (req, res) => { res.json(await deps.orders.detail(idOf(req.params.id), currentUser(req))); });
  r.post('/:id/pay', async (req, res) => {
    const u = currentUser(req);
    const outcome = await deps.payments.pay(idOf(req.params.id), u.id, parse(paymentSchema, req.body));
    res.json({ payment: outcome, order: await deps.orders.detail(idOf(req.params.id), u) });
  });
  r.post('/:id/cancel', async (req, res) => { res.json(await deps.orders.cancel(idOf(req.params.id), { id: currentUser(req).id, isAdmin: false })); });
  r.post('/:id/confirm-received', async (req, res) => {
    const u = currentUser(req);
    await deps.fulfillment.confirmReceived(u.id, idOf(req.params.id));
    res.json(await deps.orders.detail(idOf(req.params.id), u));
  });
  return r;
}
