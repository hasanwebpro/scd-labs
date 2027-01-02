import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@temo/shared';
import { ForbiddenError, UnauthorizedError } from '../../core/errors';
import type { AuthService } from '../../modules/auth/auth.service';

export const SESSION_COOKIE = 'tm_sid';

/** Resolves the session cookie (if any) into req.auth. Never rejects anonymous requests. */
export const authenticate = (auth: AuthService) => async (req: Request, _res: Response, next: NextFunction) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string' && token.length > 0) {
    const resolved = await auth.resolveSession(token);
    if (resolved) {
      req.auth = resolved.user;
      req.sessionTokenHash = resolved.tokenHash;
    }
  }
  next();
};

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.auth) return next(new UnauthorizedError());
  next();
};

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.auth) return next(new UnauthorizedError());
  if (!roles.includes(req.auth.role)) return next(new ForbiddenError());
  next();
};

/** Seller Center access: an approved (ACTIVE) seller profile is required. */
export const requireActiveSeller = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.auth) return next(new UnauthorizedError());
  if (!req.auth.sellerId || !req.auth.sellerActive) return next(new ForbiddenError('An approved seller account is required'));
  next();
};

/** Product pictures are uploaded by sellers for their listings and by administrators for any listing. */
export const requireProductEditor = (req: Request, res: Response, next: NextFunction) =>
  (req.auth?.role === 'ADMIN' ? next() : requireActiveSeller(req, res, next));
