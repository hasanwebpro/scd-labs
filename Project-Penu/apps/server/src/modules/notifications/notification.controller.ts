import { Router } from 'express';
import { markReadSchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { parse } from '../../http/validation';
import type { NotificationService } from './notification.service';

export function createNotificationRouter(notifications: NotificationService) {
  const r = Router();
  r.use(requireAuth);
  r.get('/', async (req, res) => { res.json(await notifications.list(currentUser(req).id, parsePage(req.query, 20, 50))); });
  r.get('/unread-count', async (req, res) => { res.json({ unread: await notifications.unread(currentUser(req).id) }); });
  r.post('/read', async (req, res) => { await notifications.markRead(currentUser(req).id, parse(markReadSchema, req.body ?? {}).ids); res.status(204).end(); });
  return r;
}
