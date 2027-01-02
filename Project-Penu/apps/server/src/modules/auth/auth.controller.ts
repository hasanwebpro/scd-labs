import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { changePasswordSchema, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '@temo/shared';
import { currentUser } from '../../http/context';
import { SESSION_COOKIE, requireAuth } from '../../http/middleware/auth';
import { parse } from '../../http/validation';
import type { AuthService, IssuedSession } from './auth.service';
import type { PasswordResetService } from './passwordReset.service';

export function createAuthRouter(auth: AuthService, resets: PasswordResetService, opts: { secureCookies: boolean; rateLimit: boolean }) {
  const router = Router();
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false, skip: () => !opts.rateLimit,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a few minutes.' } } });

  const setCookie = (res: Response, s: IssuedSession) =>
    res.cookie(SESSION_COOKIE, s.token, { httpOnly: true, sameSite: 'lax', secure: opts.secureCookies, expires: s.expiresAt, path: '/' });

  router.post('/register', limiter, async (req, res) => {
    const session = await auth.register(parse(registerSchema, req.body), req.get('user-agent') ?? null);
    setCookie(res, session).status(201).json({ user: session.user });
  });
  router.post('/login', limiter, async (req, res) => {
    const session = await auth.login(parse(loginSchema, req.body), req.get('user-agent') ?? null);
    setCookie(res, session).json({ user: session.user });
  });
  router.post('/logout', async (req, res) => {
    await auth.logout(req.sessionTokenHash);
    res.clearCookie(SESSION_COOKIE, { path: '/' }).status(204).end();
  });
  router.get('/me', async (req, res) => {
    res.json({ user: req.auth ? await auth.me(req.auth.id) : null });
  });
  router.post('/forgot-password', limiter, async (req, res) => {
    await resets.request(parse(forgotPasswordSchema, req.body).email);
    res.json({ message: 'If an account uses this email address, a reset link is on its way.' });
  });
  router.post('/reset-password', limiter, async (req, res) => {
    const b = parse(resetPasswordSchema, req.body);
    await resets.reset(b.token, b.newPassword);
    res.status(204).end();
  });
  router.post('/change-password', requireAuth, async (req, res) => {
    await auth.changePassword(currentUser(req).id, req.sessionTokenHash, parse(changePasswordSchema, req.body));
    res.status(204).end();
  });
  return router;
}
