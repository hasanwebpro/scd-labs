import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Mail, Mailer } from '../src/infrastructure/mail/mailer';
import { client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
const sent: Mail[] = [];
const mailer: Mailer = { send: async (mail) => { sent.push(mail); } };
let now = new Date();

beforeAll(async () => { ctx = await setupApp({ mailer, clock: { now: () => now } }); });
afterAll(() => ctx.close());

const askFor = async (email: string) => {
  sent.length = 0;
  const res = await client(ctx.app).post('/api/auth/forgot-password', { email });
  return { res, token: /token=([\w-]+)/.exec(sent[0]?.text ?? '')?.[1] ?? '' };
};

describe('forgotten password', () => {
  it('gives the same answer whether or not the account exists, and only emails real accounts', async () => {
    const real = await askFor('customer1@temo.test');
    expect(sent.map((m) => m.to)).toEqual(['customer1@temo.test']);
    const ghost = await askFor('nobody@temo.test');
    expect(sent).toEqual([]);
    expect([real.res.status, ghost.res.status]).toEqual([200, 200]);
    expect(ghost.res.body).toEqual(real.res.body);
  });

  it('sets a new password once, and signs out every device', async () => {
    const device = client(ctx.app);
    await login(device, 'customer2@temo.test', 'Customer123!');
    const { token } = await askFor('customer2@temo.test');
    const c = client(ctx.app);
    expect((await c.post('/api/auth/reset-password', { token, newPassword: 'short' })).status).toBe(400);
    expect((await c.post('/api/auth/reset-password', { token, newPassword: 'BrandNew123!' })).status).toBe(204);
    expect((await device.get('/api/auth/me')).body.user).toBeNull();
    expect((await c.post('/api/auth/login', { email: 'customer2@temo.test', password: 'Customer123!' })).status).toBe(401);
    await login(c, 'customer2@temo.test', 'BrandNew123!');
    expect((await c.post('/api/auth/reset-password', { token, newPassword: 'Another1234' })).status).toBe(422);
  });

  it('refuses unknown, replaced and expired links', async () => {
    const c = client(ctx.app);
    expect((await c.post('/api/auth/reset-password', { token: 'made-up-token-value', newPassword: 'BrandNew123!' })).status).toBe(422);
    const first = await askFor('customer3@temo.test');
    const second = await askFor('customer3@temo.test');
    expect((await c.post('/api/auth/reset-password', { token: first.token, newPassword: 'BrandNew123!' })).status).toBe(422);
    now = new Date(now.getTime() + 31 * 60_000);
    expect((await c.post('/api/auth/reset-password', { token: second.token, newPassword: 'BrandNew123!' })).status).toBe(422);
  });

  it('two simultaneous uses of one link change the password only once', async () => {
    const { token } = await askFor('customer4@temo.test');
    const results = await Promise.all(['Racing123A', 'Racing123B'].map((newPassword) => client(ctx.app).post('/api/auth/reset-password', { token, newPassword })));
    expect(results.map((r) => r.status).sort()).toEqual([204, 422]);
  });
});
