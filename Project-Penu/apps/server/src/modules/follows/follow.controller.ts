import { Router } from 'express';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf } from '../../http/validation';
import type { FollowService } from './follow.service';

export function createFollowRouter(follows: FollowService) {
  const r = Router();
  r.put('/:id/follow', requireAuth, async (req, res) => { await follows.follow(currentUser(req).id, idOf(req.params.id)); res.status(204).end(); });
  r.delete('/:id/follow', requireAuth, async (req, res) => { await follows.unfollow(currentUser(req).id, idOf(req.params.id)); res.status(204).end(); });
  return r;
}
