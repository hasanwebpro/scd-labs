import type { Request } from 'express';
import type { Role } from '@temo/shared';
import { UnauthorizedError } from '../core/errors';

export interface AuthUser { id: number; name: string; email: string; role: Role; sellerId: number | null; sellerActive: boolean }

declare module 'express-serve-static-core' {
  interface Request { auth?: AuthUser; sessionTokenHash?: string }
}

export const currentUser = (req: Request): AuthUser => {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth;
};
export const optionalUserId = (req: Request): number | null => req.auth?.id ?? null;
