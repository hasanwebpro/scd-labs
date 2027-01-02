import type { NextFunction, Request, Response } from 'express';
import type { Logger } from '../../core/logger';
import { AppError } from '../../core/errors';
import { mysqlErrorCode } from '../../db/transaction';

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } });
};

/** Single place that maps errors to HTTP responses; unexpected errors are logged and hidden. */
export const errorHandler = (logger: Logger) => (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    if (err.status >= 500) logger.error({ err }, err.message);
    // Security events: refused sign-ins and attempts to reach someone else's data. Never log the request body.
    if (err.status === 403 || (err.status === 401 && req.originalUrl.startsWith('/api/auth/'))) {
      logger.warn({ status: err.status, method: req.method, path: req.originalUrl, ip: req.ip }, 'Request refused');
    }
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  const e = err as { type?: string; status?: number; code?: string; message?: string };
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
    return;
  }
  // Two requests raced to create the same thing and MySQL's unique key stopped the second one.
  if (mysqlErrorCode(err) === 1062) {
    res.status(409).json({ error: { code: 'CONFLICT', message: 'That already exists' } });
    return;
  }
  if (e?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'Image must be 5 MB or smaller' } });
    return;
  }
  logger.error({ err, path: req.path }, 'Unhandled error');
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } });
};
