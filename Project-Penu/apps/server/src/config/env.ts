/** Typed, validated configuration. The process fails fast on invalid settings. */
import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string({ error: 'Run "npm run db:start" first, or set DATABASE_URL to a MySQL address' }).startsWith('mysql://'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  UPLOAD_DIR: z.string().default('./uploads'),
  SHIPPING_SIMULATION_INTERVAL_MS: z.coerce.number().int().nonnegative().default(45_000),
  TAX_RATE_BPS: z.coerce.number().int().nonnegative().default(0),
  FREE_SHIPPING_THRESHOLD: z.coerce.number().int().nonnegative().default(0),
  EXPRESS_SHIPPING_FEE: z.coerce.number().int().nonnegative().default(1299),
  EXPRESS_FREE_THRESHOLD: z.coerce.number().int().nonnegative().default(4900),
  STANDARD_SHIPPING_FEE: z.coerce.number().int().nonnegative().default(399),
  STANDARD_FREE_THRESHOLD: z.coerce.number().int().nonnegative().default(1000),
  RETURN_WINDOW_DAYS: z.coerce.number().int().positive().default(90),
  /** Address of the website, used in emailed links. */
  PUBLIC_URL: z.string().optional(),
  /** Listen on this address only. Empty means every network address of the computer. */
  HOST: z.string().optional(),
  /** Rupees per US dollar for imported products (interbank rate, December 2026). */
  PKR_PER_USD: z.coerce.number().positive().default(276),
  /** false: product import never contacts other stores and always shows sample items. */
  IMPORT_LIVE: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  SERVE_WEB: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
});

export type AppConfig = z.infer<typeof schema> & { rootDir: string };

export function loadConfig(overrides: Partial<Record<keyof z.infer<typeof schema>, string>> = {}): AppConfig {
  const parsed = schema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    console.error('Invalid environment configuration', z.treeifyError(parsed.error));
    process.exit(1);
  }
  return { ...parsed.data, rootDir: path.resolve(import.meta.dirname, '..', '..') };
}
