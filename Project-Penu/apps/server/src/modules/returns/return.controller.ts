import { Router } from 'express';
import { returnRequestSchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { ReturnService } from './return.service';

export function createReturnRouter(returns: ReturnService) {
  const r = Router();
  r.use(requireAuth);
  r.get('/', async (req, res) => { res.json(await returns.list({ userId: currentUser(req).id }, parsePage(req.query, 10, 50))); });
  r.get('/:id', async (req, res) => {
    const u = currentUser(req);
    res.json(await returns.detail(idOf(req.params.id), { userId: u.id, isAdmin: u.role === 'ADMIN', sellerId: u.sellerId }));
  });
  r.post('/orders/:orderId', async (req, res) => {
    res.status(201).json(await returns.request(currentUser(req).id, idOf(req.params.orderId), parse(returnRequestSchema, req.body)));
  });
  return r;
}
