import { Router } from 'express';
import { ticketCreateSchema, ticketMessageSchema, ticketStatusSchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { SupportService } from './support.service';

export function createSupportRouter(support: SupportService) {
  const r = Router();
  r.use(requireAuth);
  const viewer = (req: Parameters<typeof currentUser>[0]) => { const u = currentUser(req); return { id: u.id, isStaff: u.role === 'ADMIN' }; };
  r.get('/tickets', async (req, res) => { res.json(await support.list({ userId: currentUser(req).id }, parsePage(req.query, 20, 50))); });
  r.post('/tickets', async (req, res) => { res.status(201).json(await support.open(currentUser(req).id, parse(ticketCreateSchema, req.body))); });
  r.get('/tickets/:id', async (req, res) => { res.json(await support.detail(idOf(req.params.id), viewer(req))); });
  r.post('/tickets/:id/messages', async (req, res) => { res.json(await support.reply(idOf(req.params.id), viewer(req), parse(ticketMessageSchema, req.body).body)); });
  r.patch('/tickets/:id', async (req, res) => { res.json(await support.setStatus(idOf(req.params.id), viewer(req), parse(ticketStatusSchema, req.body).status)); });
  return r;
}
