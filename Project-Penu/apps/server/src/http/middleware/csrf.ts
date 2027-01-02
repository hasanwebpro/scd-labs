import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../../core/errors';

/**
 * CSRF defence in depth (cookies are also SameSite=Lax): state-changing requests must carry a
 * custom header, which browsers will not attach to cross-site form posts.
 */
export const requireClientHeader = (req: Request, _res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Temo-Client') !== 'web') return next(new ForbiddenError('Missing client header'));
  next();
};
