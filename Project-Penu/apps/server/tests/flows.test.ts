import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { queryRows } from '../src/db/sql';
import { CARD_DECLINE, CARD_OK, client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
beforeAll(async () => { ctx = await setupApp(); });
afterAll(() => ctx.close());

const address = { fullName: 'Test Buyer', phone: '5550100', line1: '1 Test St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States' };

async function newShopper(email = `buyer${Date.now()}${Math.random().toString(36).slice(2, 6)}@test.dev`) {
  const c = client(ctx.app);
  const reg = await c.post('/api/auth/register', { name: 'Test Buyer', email, password: 'Passw0rd!' });
  expect(reg.status).toBe(201);
  const addr = await c.post('/api/account/addresses', address);
  expect(addr.status).toBe(201);
  return { c, user: reg.body.user, addressId: addr.body.id as number };
}

async function firstInStockVariant(c: ReturnType<typeof client>, q = 'hoodie') {
  const list = await c.get(`/api/catalog/products?q=${q}`);
  const detail = await c.get(`/api/catalog/products/${list.body.items[0].slug}`);
  const v = detail.body.variants.find((x: { stock: number }) => x.stock > 5);
  return { product: detail.body, variant: v };
}

describe('security & auth', () => {
  it('rejects state-changing requests without the client header (CSRF)', async () => {
    const res = await (await import('supertest')).default(ctx.app).post('/api/auth/login').send({ email: 'a@b.c', password: 'x' });
    expect(res.status).toBe(403);
  });
  it('validates registration input and prevents duplicate emails', async () => {
    const c = client(ctx.app);
    expect((await c.post('/api/auth/register', { name: 'A', email: 'bad', password: 'short' })).status).toBe(400);
    expect((await c.post('/api/auth/register', { name: 'Dup', email: 'shopper@temo.test', password: 'Passw0rd!' })).status).toBe(409);
  });
  it('keeps a persistent session and logs out', async () => {
    const c = client(ctx.app);
    await login(c, 'shopper@temo.test', 'Shopper123!');
    expect((await c.get('/api/auth/me')).body.user.email).toBe('shopper@temo.test');
    await c.post('/api/auth/logout');
    expect((await c.get('/api/auth/me')).body.user).toBeNull();
  });
  it('enforces role-based access', async () => {
    const c = client(ctx.app);
    expect((await c.get('/api/admin/stats')).status).toBe(401);
    await login(c, 'shopper@temo.test', 'Shopper123!');
    expect((await c.get('/api/admin/stats')).status).toBe(403);
    expect((await c.get('/api/seller/stats')).status).toBe(403);
  });
  it('gives new users the welcome coupon bundle', async () => {
    const { c } = await newShopper();
    const mine = await c.get('/api/catalog/coupons/mine');
    expect(mine.body.items.map((x: { code: string }) => x.code).sort()).toEqual(['WELCOME10', 'WELCOME20', 'WELCOME3']);
  });
});

describe('catalog', () => {
  it('searches, filters and sorts', async () => {
    const c = client(ctx.app);
    const res = await c.get('/api/catalog/products?q=dress&sort=price_asc');
    expect(res.body.total).toBeGreaterThan(0);
    const prices = res.body.items.map((i: { price: number }) => i.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    const filtered = await c.get('/api/catalog/products?category=electronics&minPrice=2000&maxPrice=4000&minRating=0');
    filtered.body.items.forEach((i: { price: number }) => { expect(i.price).toBeGreaterThanOrEqual(2000); expect(i.price).toBeLessThanOrEqual(4000); });
  });
  it('returns product detail with variants, options and rating breakdown', async () => {
    const { product } = await firstInStockVariant(client(ctx.app), 'sneakers');
    expect(product.variants.length).toBeGreaterThan(1);
    expect(product.options.map((o: { name: string }) => o.name)).toContain('Size');
    expect(Object.keys(product.ratingBreakdown)).toHaveLength(5);
  });
  it('suggests searches and serves the home page', async () => {
    const c = client(ctx.app);
    expect((await c.get('/api/catalog/search/suggestions?q=yoga')).body.items.length).toBeGreaterThan(0);
    const home = await c.get('/api/catalog/home');
    expect(home.body.banners.length).toBeGreaterThan(0);
    expect(home.body.flashDeals.items.length).toBeGreaterThan(0);
  });
});

describe('recommendations', () => {
  it('puts the category a shopper keeps viewing at the top of their feed', async () => {
    const { c } = await newShopper();
    const guestTop = (await client(ctx.app).get('/api/catalog/feed?pageSize=5')).body.items as { id: number }[];
    const [liked] = await queryRows<{ slug: string; categoryId: number }>(ctx.container.db, sql`
      SELECT slug, category_id AS categoryId FROM products WHERE status = 'ACTIVE'
      AND category_id <> (SELECT category_id FROM products WHERE id = ${guestTop[0].id}) ORDER BY sold_count, id LIMIT 1`);
    // Enough views that the shopper's interest outweighs the popularity part of the score.
    for (let i = 0; i < 40; i++) await c.get(`/api/catalog/products/${liked.slug}`);
    const feed = (await c.get('/api/catalog/feed?pageSize=5')).body.items as { id: number }[];
    const [first] = await queryRows<{ categoryId: number }>(ctx.container.db, sql`SELECT category_id AS categoryId FROM products WHERE id = ${feed[0].id}`);
    expect(first.categoryId).toBe(liked.categoryId);
  });
});

describe('shopping: cart → checkout → payment → fulfilment → review → return', () => {
  it('runs the full buyer journey with stock, coupons and refunds', async () => {
    const { c, addressId } = await newShopper();
    const { product, variant } = await firstInStockVariant(c);
    const stockBefore = variant.stock;

    // wishlist
    expect((await c.put(`/api/wishlist/${product.id}`)).status).toBe(204);
    expect((await c.get('/api/wishlist')).body.items[0].id).toBe(product.id);

    // cart
    const added = await c.post('/api/cart/items', { variantId: variant.id, quantity: 3 });
    expect(added.status).toBe(201);
    expect(added.body.itemCount).toBe(3);
    const tooMany = await c.post('/api/cart/items', { variantId: variant.id, quantity: 99 });
    expect(tooMany.status).toBe(422);

    // coupon quote: WELCOME3 requires $10 spend
    const quote = await c.post('/api/orders/quote', { shippingMethod: 'STANDARD', couponCode: 'WELCOME3' });
    expect(quote.body.couponDiscount).toBe(300);
    expect(quote.body.total).toBe(quote.body.itemsSubtotal - 300 + quote.body.shippingFee - quote.body.shippingDiscount + quote.body.tax);

    // declined card leaves an unpaid order that can be retried
    const placed = await c.post('/api/orders', { addressId, shippingMethod: 'STANDARD', couponCode: 'WELCOME3', payment: { method: 'CARD', card: CARD_DECLINE } });
    expect(placed.status).toBe(201);
    expect(placed.body.payment.status).toBe('FAILED');
    const orderId = placed.body.orderId;
    expect((await c.get('/api/cart')).body.items).toHaveLength(0);
    const retry = await c.post(`/api/orders/${orderId}/pay`, { method: 'CARD', card: CARD_OK });
    expect(retry.body.payment.status).toBe('SUCCEEDED');
    expect(retry.body.order.status).toBe('AWAITING_SHIPMENT');
    expect(retry.body.order.total).toBe(quote.body.total);

    // stock reserved
    const after = await c.get(`/api/catalog/products/${product.slug}`);
    expect(after.body.variants.find((v: { id: number }) => v.id === variant.id).stock).toBe(stockBefore - 3);

    // coupon is single use
    const reuse = await c.post('/api/orders/quote', { shippingMethod: 'STANDARD', couponCode: 'WELCOME3' });
    expect(reuse.body.couponDiscount).toBe(0);

    // seller ships, carrier advances, order is delivered
    const seller = client(ctx.app);
    const [sellerUser] = await queryRows<{ email: string }>(ctx.container.db, sql`SELECT email FROM users u JOIN sellers s ON s.user_id = u.id WHERE s.id = ${product.seller.id}`);
    await login(seller, sellerUser.email, 'Seller123!');
    const queue = await seller.get('/api/seller/orders?status=PENDING');
    const shipment = queue.body.items.find((s: { orderId: number }) => s.orderId === orderId);
    expect(shipment).toBeTruthy();
    expect((await seller.post(`/api/seller/shipments/${shipment.shipment.id}/ship`, { carrier: 'Penu Logistics' })).status).toBe(204);
    let order = (await c.get(`/api/orders/${orderId}`)).body;
    expect(order.status).toBe('SHIPPED');
    expect(order.shipments[0].trackingNumber).toBeTruthy();
    expect(order.canCancel).toBe(false);
    expect((await c.post(`/api/orders/${orderId}/cancel`)).status).toBe(422);
    await c.post(`/api/orders/${orderId}/confirm-received`);
    order = (await c.get(`/api/orders/${orderId}`)).body;
    expect(order.status).toBe('DELIVERED');
    expect(order.canReturn).toBe(true);

    // verified review updates product rating
    const review = await c.post('/api/reviews', { orderItemId: order.items[0].id, rating: 5, body: 'Lovely and warm, fits well.' });
    expect(review.status).toBe(201);
    expect((await c.post('/api/reviews', { orderItemId: order.items[0].id, rating: 4, body: 'Second try' })).status).toBe(409);

    // return 1 unit → seller approves → refund to card, restock
    const ret = await c.post(`/api/returns/orders/${orderId}`, { items: [{ orderItemId: order.items[0].id, quantity: 1 }], reason: 'Size or fit issue', refundDestination: 'ORIGINAL' });
    expect(ret.status).toBe(201);
    expect((await c.post(`/api/returns/orders/${orderId}`, { items: [{ orderItemId: order.items[0].id, quantity: 3 }], reason: 'Changed my mind' })).status).toBe(422);
    const decided = await seller.post(`/api/seller/returns/${ret.body.id}/decision`, { approve: true });
    expect(decided.body.status).toBe('REFUNDED');
    order = (await c.get(`/api/orders/${orderId}`)).body;
    expect(order.paymentStatus).toBe('PARTIALLY_REFUNDED');
    expect(order.refundedAmount).toBe(ret.body.refundAmount);
    const restocked = await c.get(`/api/catalog/products/${product.slug}`);
    expect(restocked.body.variants.find((v: { id: number }) => v.id === variant.id).stock).toBe(stockBefore - 2);
  });

  it('pays with credit balance and cancels with a refund to the balance', async () => {
    const c = client(ctx.app);
    await login(c, 'shopper@temo.test', 'Shopper123!');
    const me = (await c.get('/api/auth/me')).body.user;
    const addressId = (await c.get('/api/account/addresses')).body.items[0].id;
    const cart = await c.get('/api/cart');
    await c.post('/api/cart/remove', { ids: cart.body.items.map((i: { id: number }) => i.id) });
    const { variant } = await firstInStockVariant(c, 'pens');
    await c.post('/api/cart/items', { variantId: variant.id, quantity: 1 });
    const placed = await c.post('/api/orders', { addressId, shippingMethod: 'STANDARD', payment: { method: 'CREDIT_BALANCE' } });
    expect(placed.body.payment.status).toBe('SUCCEEDED');
    const order = (await c.get(`/api/orders/${placed.body.orderId}`)).body;
    expect((await c.get('/api/auth/me')).body.user.creditBalance).toBe(me.creditBalance - order.total);
    const cancelled = await c.post(`/api/orders/${order.id}/cancel`);
    expect(cancelled.body.status).toBe('CANCELLED');
    expect(cancelled.body.paymentStatus).toBe('REFUNDED');
    expect((await c.get('/api/auth/me')).body.user.creditBalance).toBe(me.creditBalance);
  });

  it('supports cash on delivery captured at delivery', async () => {
    const { c, addressId } = await newShopper();
    const { variant } = await firstInStockVariant(c, 'yoga');
    await c.post('/api/cart/items', { variantId: variant.id, quantity: 1 });
    const placed = await c.post('/api/orders', { addressId, shippingMethod: 'EXPRESS', payment: { method: 'COD' } });
    expect(placed.body.payment.status).toBe('PENDING');
    const order = (await c.get(`/api/orders/${placed.body.orderId}`)).body;
    expect(order.paymentStatus).toBe('COD_PENDING');
    const s = order.shipments[0];
    await ctx.container.fulfillment.ship(null, s.id);
    for (let i = 0; i < 3; i++) await ctx.container.fulfillment.advance(s.id);
    const done = (await c.get(`/api/orders/${order.id}`)).body;
    expect(done.status).toBe('DELIVERED');
    expect(done.paymentStatus).toBe('PAID');
    expect(done.shipments[0].events.length).toBe(4);
  });

  it('merges a guest cart after sign-in and previews prices for guests', async () => {
    const guest = client(ctx.app);
    const { variant } = await firstInStockVariant(guest, 'lamp');
    const preview = await guest.post('/api/cart/preview', { items: [{ variantId: variant.id, quantity: 2 }] });
    expect(preview.body.itemCount).toBe(2);
    const { c } = await newShopper();
    const merged = await c.post('/api/cart/merge', { items: [{ variantId: variant.id, quantity: 2 }] });
    expect(merged.body.itemCount).toBe(2);
  });
});

describe('seller & admin operations', () => {
  it('lets a user apply as a seller, admin approve, and the seller manage listings', async () => {
    const { c } = await newShopper();
    const applied = await c.post('/api/seller/apply', { storeName: 'Test Gadgets Hub', description: 'Gadgets for testing purposes.' });
    expect(applied.body.status).toBe('PENDING');
    const admin = client(ctx.app);
    await login(admin, 'admin@temo.test', 'Admin123!');
    const approved = await admin.patch(`/api/admin/sellers/${applied.body.id}`, { status: 'ACTIVE' });
    expect(approved.body.status).toBe('ACTIVE');

    const categories = (await c.get('/api/catalog/categories')).body.items;
    const created = await c.post('/api/seller/products', {
      title: 'Test Product Ultra Gadget', description: 'A very useful gadget for tests.', categoryId: categories[3].id,
      images: ['/static/products/test.svg'], tags: ['gadget'], freeShipping: true, status: 'ACTIVE',
      variants: [{ sku: 'TST-1', attributes: { Color: 'Red' }, price: 1500, compareAtPrice: 3000, stock: 10 }, { sku: 'TST-2', attributes: { Color: 'Blue' }, price: 1500, stock: 0 }],
    });
    expect(created.status).toBe(201);
    expect((await c.get('/api/catalog/products?q=ultra%20gadget')).body.total).toBe(1);
    const v = created.body.variants[0];
    expect((await c.post(`/api/seller/variants/${v.id}/stock`, { delta: -15 })).status).toBe(422);
    expect((await c.post(`/api/seller/variants/${v.id}/stock`, { delta: 5 })).body.stock).toBe(15);
    expect((await c.patch(`/api/seller/variants/${v.id}/price`, { price: 1200, compareAtPrice: 1100 })).status).toBe(422);

    // admin bans the listing → hidden from storefront
    expect((await admin.patch(`/api/admin/products/${created.body.id}`, { status: 'BANNED' })).status).toBe(204);
    expect((await c.get(`/api/catalog/products/${created.body.slug}`)).status).toBe(404);
    const stats = await c.get('/api/seller/stats');
    expect(stats.body.salesByDay).toHaveLength(14);
    expect((await admin.get('/api/admin/audit-logs')).body.items.length).toBeGreaterThan(0);
  });

  it('admin manages coupons, flash deals, banners, users and tickets', async () => {
    const admin = client(ctx.app);
    await login(admin, 'admin@temo.test', 'Admin123!');
    const stats = await admin.get('/api/admin/stats');
    expect(stats.body.gmv).toBeGreaterThan(0);
    const coupon = await admin.post('/api/admin/coupons', { code: 'TEST5', description: '$5 off', type: 'FIXED', value: 500, minSpend: 0 });
    expect(coupon.status).toBe(201);
    expect((await admin.post('/api/admin/coupons', { code: 'TEST5', description: 'dup', type: 'FIXED', value: 500 })).status).toBe(422);
    const banner = await admin.post('/api/admin/banners', { title: 'Test banner' });
    expect(banner.status).toBe(201);
    const [variantId] = await queryRows<{ id: number; price: number }>(ctx.container.db, sql`SELECT id, price FROM product_variants ORDER BY id LIMIT 1`);
    const deal = await admin.post('/api/admin/flash-deals', { variantId: variantId.id, dealPrice: Math.floor(variantId.price / 2), startsAt: new Date(Date.now() - 1000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString(), quantityLimit: 10 });
    expect(deal.status).toBe(201);
    expect(deal.body.isActive).toBe(true);

    const shopper = client(ctx.app);
    const user = await login(shopper, 'shopper@temo.test', 'Shopper123!');
    const t = await shopper.post('/api/support/tickets', { subject: 'Where is my parcel?', category: 'SHIPPING', message: 'It has been a while, please help.' });
    expect(t.status).toBe(201);
    const replied = await admin.post(`/api/admin/tickets/${t.body.id}/messages`, { body: 'It is on its way!' });
    expect(replied.body.status).toBe('AWAITING_CUSTOMER');
    expect((await shopper.get(`/api/support/tickets/${t.body.id}`)).body.messages).toHaveLength(2);

    expect((await admin.patch(`/api/admin/users/${user.id}`, { status: 'BANNED' })).body.status).toBe('BANNED');
    expect((await shopper.get('/api/auth/me')).body.user).toBeNull();
    expect((await shopper.post('/api/auth/login', { email: 'shopper@temo.test', password: 'Shopper123!' })).status).toBe(403);
    await admin.patch(`/api/admin/users/${user.id}`, { status: 'ACTIVE' });
  });
});
