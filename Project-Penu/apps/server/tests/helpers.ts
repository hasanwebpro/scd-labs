import request from 'supertest';
import { loadConfig } from '../src/config/env';
import { createContainer, type ContainerOptions } from '../src/container';
import { createLogger } from '../src/core/logger';
import { openDatabase, runMigrations } from '../src/db/client';
import { databaseUrl, dropDatabase, recreateDatabase } from '../src/db/databases';
import { seed } from '../src/db/seed/index';
import { createApp } from '../src/http/app';

/** A fresh MySQL database with the demo data, plus the app, for one test file. `close` drops it. */
export async function setupApp(opts: Omit<ContainerOptions, 'bcryptRounds'> = {}) {
  const base = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', SHIPPING_SIMULATION_INTERVAL_MS: '0', PKR_PER_USD: '280' });
  const url = databaseUrl(base.DATABASE_URL, `temo_test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`);
  const config = { ...base, DATABASE_URL: url };
  await recreateDatabase(url);
  const db = openDatabase(url);
  await runMigrations(db);
  await seed(db, config.rootDir, { quiet: true });
  const container = createContainer(db, config, createLogger(config), { ...opts, bcryptRounds: 4 });
  const app = createApp(container);
  const close = async () => { await db.close(); await dropDatabase(url); };
  return { app, db, container, close };
}

/** A cookie-keeping client that sends the CSRF header on every request. */
export function client(app: Awaited<ReturnType<typeof setupApp>>['app']) {
  const agent = request.agent(app);
  const h = (r: request.Test) => r.set('X-Temo-Client', 'web');
  return {
    get: (url: string) => h(agent.get(url)),
    post: (url: string, body?: object) => h(agent.post(url)).send(body ?? {}),
    put: (url: string, body?: object) => h(agent.put(url)).send(body ?? {}),
    patch: (url: string, body?: object) => h(agent.patch(url)).send(body ?? {}),
    del: (url: string) => h(agent.delete(url)),
  };
}

export const login = async (c: ReturnType<typeof client>, email: string, password: string) => {
  const res = await c.post('/api/auth/login', { email, password });
  if (res.status !== 200) throw new Error(`login failed ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.user;
};
export const CARD_OK = { number: '4242 4242 4242 4242', expMonth: 12, expYear: 2034, cvc: '123', name: 'Test Buyer' };
export const CARD_DECLINE = { ...CARD_OK, number: '4000000000000002' };
