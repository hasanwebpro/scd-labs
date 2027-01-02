import { Router } from 'express';
import { z } from 'zod';
import { addToCartSchema, checkoutQuoteSchema, mergeCartSchema, updateCartItemSchema } from '@temo/shared';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { CartService } from './cart.service';

export function createCartRouter(cart: CartService) {
  const r = Router();
  r.post('/preview', async (req, res) => { res.json(await cart.preview(parse(mergeCartSchema, req.body).items)); });
  r.use(requireAuth);
  r.get('/', async (req, res) => {
    const q = parse(checkoutQuoteSchema, req.query);
    res.json(await cart.get(currentUser(req).id, q.shippingMethod, q.couponCode));
  });
  r.get('/count', async (req, res) => { res.json({ count: await cart.count(currentUser(req).id) }); });
  r.post('/items', async (req, res) => { const b = parse(addToCartSchema, req.body); res.status(201).json(await cart.add(currentUser(req).id, b.variantId, b.quantity)); });
  r.patch('/items/:id', async (req, res) => { res.json(await cart.update(currentUser(req).id, idOf(req.params.id), parse(updateCartItemSchema, req.body))); });
  r.delete('/items/:id', async (req, res) => { res.json(await cart.remove(currentUser(req).id, [idOf(req.params.id)])); });
  r.post('/remove', async (req, res) => { res.json(await cart.remove(currentUser(req).id, parse(z.object({ ids: z.array(z.number().int().positive()).max(200) }), req.body).ids)); });
  r.post('/select-all', async (req, res) => { res.json(await cart.selectAll(currentUser(req).id, parse(z.object({ selected: z.boolean() }), req.body).selected)); });
  r.post('/merge', async (req, res) => { res.json(await cart.merge(currentUser(req).id, parse(mergeCartSchema, req.body).items)); });
  return r;
}
