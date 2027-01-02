import { Router } from 'express';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf } from '../../http/validation';
import type { WishlistService } from './wishlist.service';

export function createWishlistRouter(wishlist: WishlistService) {
  const r = Router();
  r.use(requireAuth);
  r.get('/', async (req, res) => { res.json({ items: await wishlist.list(currentUser(req).id) }); });
  r.get('/ids', async (req, res) => { res.json({ ids: await wishlist.ids(currentUser(req).id) }); });
  r.put('/:productId', async (req, res) => { await wishlist.add(currentUser(req).id, idOf(req.params.productId)); res.status(204).end(); });
  r.delete('/:productId', async (req, res) => { await wishlist.remove(currentUser(req).id, idOf(req.params.productId)); res.status(204).end(); });
  return r;
}
