/** The same or competing actions sent at the same moment. Real MySQL runs them on separate connections. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { queryRows } from '../src/db/sql';
import { CARD_DECLINE, CARD_OK, client, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
beforeAll(async () => { ctx = await setupApp(); });
afterAll(() => ctx.close());

const rows = <T>(query: ReturnType<typeof sql>) => queryRows<T>(ctx.container.db, query);
const one = async <T>(query: ReturnType<typeof sql>) => (await rows<T>(query))[0];
let serial = 0;

async function shopper() {
  const c = client(ctx.app);
  const reg = await c.post('/api/auth/register', { name: 'Race Buyer', email: `race${++serial}@test.dev`, password: 'Passw0rd!' });
  expect(reg.status).toBe(201);
  const address = { fullName: 'Race Buyer', phone: '5550100', line1: '1 Test St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States' };
  const addr = await c.post('/api/account/addresses', address);
  return { c, id: reg.body.user.id as number, addressId: addr.body.id as number };
}

/** A different product option each time, so tests do not disturb one another. */
const variantWithStock = () => one<{ id: number; price: number; stock: number }>(sql`
  SELECT v.id, v.price, v.stock FROM product_variants v JOIN products p ON p.id = v.product_id
  WHERE p.status = 'ACTIVE' AND v.is_active = 1 AND v.stock > 20
    AND v.id NOT IN (SELECT variant_id FROM flash_deals) AND v.id NOT IN (SELECT variant_id FROM order_items)
  ORDER BY v.id DESC LIMIT 1 OFFSET ${sql.raw(String(serial))}`);

const stockOf = async (variantId: number) => (await one<{ stock: number }>(sql`SELECT stock FROM product_variants WHERE id = ${variantId}`)).stock;

async function fillCart(buyer: Awaited<ReturnType<typeof shopper>>, variantId: number, quantity = 1) {
  expect((await buyer.c.post('/api/cart/items', { variantId, quantity })).status).toBeLessThan(300);
}
const order = (buyer: Awaited<ReturnType<typeof shopper>>, payment: object, couponCode?: string) =>
  buyer.c.post('/api/orders', { addressId: buyer.addressId, shippingMethod: 'STANDARD', payment, couponCode });
const card = { method: 'CARD', card: CARD_OK };
const succeededCharges = async (orderId: number) =>
  (await one<{ n: number }>(sql`SELECT COUNT(*) AS n FROM payments WHERE order_id = ${orderId} AND kind = 'CHARGE' AND status = 'SUCCEEDED'`)).n;

/** A paid order whose only parcel has been delivered. */
async function deliveredOrder(quantity: number) {
  const buyer = await shopper();
  const v = await variantWithStock();
  await fillCart(buyer, v.id, quantity);
  const placed = await order(buyer, card);
  const { id: shipmentId } = await one<{ id: number }>(sql`SELECT id FROM shipments WHERE order_id = ${placed.body.orderId}`);
  await ctx.container.fulfillment.ship(null, shipmentId);
  for (let i = 0; i < 3; i++) await ctx.container.fulfillment.advance(shipmentId);
  const { id: orderItemId } = await one<{ id: number }>(sql`SELECT id FROM order_items WHERE order_id = ${placed.body.orderId}`);
  return { buyer, orderId: placed.body.orderId as number, orderItemId, variantId: v.id };
}
const askReturn = (o: Awaited<ReturnType<typeof deliveredOrder>>, quantity: number) =>
  o.buyer.c.post(`/api/returns/orders/${o.orderId}`, { items: [{ orderItemId: o.orderItemId, quantity }], reason: 'Changed my mind' });

describe('two requests at the same moment', () => {
  it('charges an order only once', async () => {
    const buyer = await shopper();
    await fillCart(buyer, (await variantWithStock()).id);
    const { body } = await order(buyer, { method: 'CARD', card: CARD_DECLINE });
    const pay = () => buyer.c.post(`/api/orders/${body.orderId}/pay`, card);
    const statuses = (await Promise.all([pay(), pay()])).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 422]);
    expect(await succeededCharges(body.orderId)).toBe(1);
  });

  it('turns one cart into one order', async () => {
    const buyer = await shopper();
    await fillCart(buyer, (await variantWithStock()).id);
    const results = await Promise.all([order(buyer, card), order(buyer, card)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 422]);
  });

  it('restocks a cancelled order only once', async () => {
    const buyer = await shopper();
    const v = await variantWithStock();
    await fillCart(buyer, v.id, 3);
    const { body } = await order(buyer, card);
    const cancel = () => buyer.c.post(`/api/orders/${body.orderId}/cancel`);
    await Promise.all([cancel(), cancel()]);
    expect(await stockOf(v.id)).toBe(v.stock);
  });

  it('accepts only one return for the same units', async () => {
    const o = await deliveredOrder(2);
    const statuses = (await Promise.all([askReturn(o, 2), askReturn(o, 2)])).map((r) => r.status);
    expect(statuses.filter((s) => s < 300)).toHaveLength(1);
  });

  it('refunds an approved return only once', async () => {
    const o = await deliveredOrder(2);
    const ret = await askReturn(o, 1);
    const approve = () => ctx.container.returns.decide(ret.body.id, { userId: 1, isAdmin: true, sellerId: null }, { approve: true });
    const results = await Promise.allSettled([approve(), approve()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const { n } = await one<{ n: number }>(sql`SELECT COUNT(*) AS n FROM payments WHERE order_id = ${o.orderId} AND kind = 'REFUND'`);
    expect(n).toBe(1);
  });

  it('never spends the same store credit twice', async () => {
    const buyer = await shopper();
    const v = await variantWithStock();
    const unpaid: number[] = [];
    for (let i = 0; i < 2; i++) {
      await fillCart(buyer, v.id);
      unpaid.push((await order(buyer, { method: 'CARD', card: CARD_DECLINE })).body.orderId);
    }
    const { total } = await one<{ total: number }>(sql`SELECT total FROM orders WHERE id = ${unpaid[0]}`);
    await ctx.container.db.execute(sql`UPDATE users SET credit_balance = ${total} WHERE id = ${buyer.id}`);
    const results = await Promise.all(unpaid.map((id) => buyer.c.post(`/api/orders/${id}/pay`, { method: 'CREDIT_BALANCE' })));
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(results.map((r) => r.body.payment.status).sort()).toEqual(['FAILED', 'SUCCEEDED']);
  });

  it('gives a one-use coupon to one buyer only', async () => {
    await ctx.container.coupons.create({ code: 'ONCE', description: 'One use only', type: 'FIXED', value: 100, minSpend: 0, perUserLimit: 1,
      usageLimit: 1, newUsersOnly: false, isActive: true, isPublic: true });
    const buyers = [await shopper(), await shopper()];
    const v = await variantWithStock();
    for (const b of buyers) await fillCart(b, v.id);
    const results = await Promise.all(buyers.map((b) => order(b, card, 'ONCE')));
    expect(results.map((r) => r.status).sort()).toEqual([201, 422]);
  });

  it('sells no more lightning-deal units than the limit', async () => {
    const buyers = [await shopper(), await shopper()];
    const v = await variantWithStock();
    await ctx.container.promotions.createDeal({ variantId: v.id, dealPrice: Math.floor(v.price / 2), quantityLimit: 1,
      startsAt: new Date(Date.now() - 60_000).toISOString(), endsAt: new Date(Date.now() + 3_600_000).toISOString() });
    for (const b of buyers) await fillCart(b, v.id);
    await Promise.all(buyers.map((b) => order(b, card)));
    const { sold } = await one<{ sold: number }>(sql`SELECT sold_count AS sold FROM flash_deals WHERE variant_id = ${v.id}`);
    expect(sold).toBe(1);
  });
});

describe('admin and coupon rules', () => {
  it('will not mark an order delivered while a parcel is still unshipped', async () => {
    const buyer = await shopper();
    const items = await rows<{ id: number }>(sql`
      SELECT MAX(v.id) AS id FROM product_variants v JOIN products p ON p.id = v.product_id
      WHERE p.status = 'ACTIVE' AND v.stock > 20 AND v.id NOT IN (SELECT variant_id FROM flash_deals) GROUP BY p.seller_id LIMIT 2`);
    for (const item of items) await fillCart(buyer, item.id);
    const { body } = await order(buyer, card);
    const parcels = await rows<{ id: number }>(sql`SELECT id FROM shipments WHERE order_id = ${body.orderId}`);
    expect(parcels).toHaveLength(2);
    await ctx.container.fulfillment.ship(null, parcels[0].id);
    const admin = client(ctx.app);
    await admin.post('/api/auth/login', { email: 'admin@temo.test', password: 'Admin123!' });
    const res = await admin.post(`/api/admin/orders/${body.orderId}/status`, { status: 'DELIVERED' });
    expect(res.status).toBe(422);
  });

  it('rejects a coupon that ends before it starts', async () => {
    const admin = client(ctx.app);
    await admin.post('/api/auth/login', { email: 'admin@temo.test', password: 'Admin123!' });
    const res = await admin.post('/api/admin/coupons', { code: 'BACKWARDS', description: 'Bad dates', type: 'FIXED', value: 100,
      startsAt: '2027-02-01T00:00:00.000Z', endsAt: '2027-01-01T00:00:00.000Z' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
