import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { queryRows } from '../src/db/sql';
import { CARD_OK, client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
let owner: ReturnType<typeof client>;
let stranger: ReturnType<typeof client>;
let orderId: number;
let orderItemId: number;
let addressId: number;

const one = async <T>(query: ReturnType<typeof sql>) => (await queryRows<T>(ctx.container.db, query))[0];

async function register(email: string) {
  const c = client(ctx.app);
  expect((await c.post('/api/auth/register', { name: 'Test Buyer', email, password: 'Passw0rd!' })).status).toBe(201);
  return c;
}

/** One delivered order of two units, owned by `owner`. */
beforeAll(async () => {
  ctx = await setupApp();
  owner = await register('owner@test.dev');
  stranger = await register('stranger@test.dev');
  const address = { fullName: 'Owner', phone: '5550100', line1: '1 Test St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States' };
  addressId = (await owner.post('/api/account/addresses', address)).body.id;
  const { id } = await one<{ id: number }>(sql`SELECT v.id FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE p.status = 'ACTIVE' AND v.stock > 20 AND v.id NOT IN (SELECT variant_id FROM flash_deals) ORDER BY v.id LIMIT 1`);
  await owner.post('/api/cart/items', { variantId: id, quantity: 2 });
  orderId = (await owner.post('/api/orders', { addressId, shippingMethod: 'STANDARD', payment: { method: 'CARD', card: CARD_OK } })).body.orderId;
  const shipment = await one<{ id: number }>(sql`SELECT id FROM shipments WHERE order_id = ${orderId}`);
  await ctx.container.fulfillment.ship(null, shipment.id);
  for (let i = 0; i < 3; i++) await ctx.container.fulfillment.advance(shipment.id);
  orderItemId = (await one<{ id: number }>(sql`SELECT id FROM order_items WHERE order_id = ${orderId}`)).id;
});
afterAll(() => ctx.close());

const askReturn = (who: ReturnType<typeof client>, items: { orderItemId: number; quantity: number }[]) =>
  who.post(`/api/returns/orders/${orderId}`, { items, reason: 'Changed my mind' });

describe('money', () => {
  it('refuses a return that names one item twice to get more units back than were bought', async () => {
    const res = await askReturn(owner, [{ orderItemId, quantity: 2 }, { orderItemId, quantity: 2 }]);
    expect(res.status).toBe(422);
  });
});

describe('one shopper cannot reach another shopper\'s things', () => {
  it('blocks reading, paying, cancelling, confirming and returning an order', async () => {
    const attempts = await Promise.all([
      stranger.get(`/api/orders/${orderId}`),
      stranger.post(`/api/orders/${orderId}/pay`, { method: 'CARD', card: CARD_OK }),
      stranger.post(`/api/orders/${orderId}/cancel`),
      stranger.post(`/api/orders/${orderId}/confirm-received`),
      askReturn(stranger, [{ orderItemId, quantity: 1 }]),
    ]);
    expect(attempts.map((r) => r.status)).toEqual([403, 403, 403, 403, 403]);
  });

  it('blocks deleting their address and using admin pages', async () => {
    expect((await stranger.del(`/api/account/addresses/${addressId}`)).status).toBe(404);
    expect((await stranger.get('/api/admin/users')).status).toBe(403);
    expect((await client(ctx.app).get('/api/orders')).status).toBe(401);
  });
});

describe('browser and sign-in protection', () => {
  it('sends a Content-Security-Policy that allows scripts from this site only', async () => {
    const csp = (await client(ctx.app).get('/api/catalog/categories')).headers['content-security-policy'] ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
  });

  it('treats quotes and SQL words in a search as plain text', async () => {
    const res = await client(ctx.app).get(`/api/catalog/products?q=${encodeURIComponent("' OR 1=1 -- ")}`);
    expect(res.status).toBe(200);
    expect((await one<{ n: number }>(sql`SELECT COUNT(*) AS n FROM users`)).n).toBeGreaterThan(40);
  });

  it('gives the same answer for an unknown email and a wrong password', async () => {
    const guest = client(ctx.app);
    const unknown = await guest.post('/api/auth/login', { email: 'nobody@test.dev', password: 'Passw0rd!' });
    const wrong = await guest.post('/api/auth/login', { email: 'owner@test.dev', password: 'Wrong-pass1' });
    expect([unknown.status, wrong.status]).toEqual([401, 401]);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it('records a refused sign-in without the password', async () => {
    const warn = vi.spyOn(ctx.container.logger, 'warn');
    await expect(login(client(ctx.app), 'owner@test.dev', 'Secret-guess-9')).rejects.toThrow();
    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Secret-guess-9');
    warn.mockRestore();
  });

  it('stops repeated sign-in attempts in production', async () => {
    const { createApp } = await import('../src/http/app');
    const app = createApp({ ...ctx.container, config: { ...ctx.container.config, NODE_ENV: 'production' } });
    const guest = client(app);
    const statuses: number[] = [];
    for (let i = 0; i < 55; i++) statuses.push((await guest.post('/api/auth/login', { email: 'owner@test.dev', password: 'Wrong-pass1' })).status);
    expect(statuses).toContain(429);
  });
});
