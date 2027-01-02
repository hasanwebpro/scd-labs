import { Router } from 'express';
import { reviewSchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { ReviewService } from './review.service';

export function createReviewRouter(reviews: ReviewService) {
  const r = Router();
  r.get('/product/:productId', async (req, res) => {
    const rating = Number(req.query.rating);
    res.json(await reviews.list(idOf(req.params.productId), {
      rating: rating >= 1 && rating <= 5 ? rating : undefined, sort: req.query.sort === 'helpful' ? 'helpful' : 'recent',
    }, parsePage(req.query, 10, 50)));
  });
  r.post('/', requireAuth, async (req, res) => { await reviews.create(currentUser(req).id, parse(reviewSchema, req.body)); res.status(201).json({ ok: true }); });
  r.post('/:id/helpful', requireAuth, async (req, res) => { await reviews.markHelpful(idOf(req.params.id)); res.status(204).end(); });
  return r;
}
