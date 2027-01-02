import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { queryRows } from '../src/db/sql';
import { CARD_OK, client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
let shopper: ReturnType<typeof client>;
let admin: ReturnType<typeof client>;
let seller: ReturnType<typeof client>;
let storeId: number;
let storeSlug: string;
let variant: { id: number; productId: number; price: number };

const titles = async (c: ReturnType<typeof client>) => (await c.get('/api/notifications')).body.items.map((n: { title: string }) => n.title);

beforeAll(async () => {
  ctx = await setupApp();
  [shopper, admin, seller] = [client(ctx.app), client(ctx.app), client(ctx.app)];
  await shopper.post('/api/auth/register', { name: 'Bell Tester', email: 'bell@test.dev', password: 'Passw0rd!' });
  await login(admin, 'admin@temo.test', 'Admin123!');
  const user = await login(seller, 'seller1@temo.test', 'Seller123!');
  storeId = user.seller.id; storeSlug = user.seller.slug;
  [variant] = await queryRows<typeof variant>(ctx.db, sql`SELECT v.id, v.product_id AS productId, v.price FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE p.seller_id = ${storeId} AND v.stock > 20 AND v.price > 500 AND v.id NOT IN (SELECT variant_id FROM flash_deals) ORDER BY v.id LIMIT 1`);
});
afterAll(() => ctx.close());

describe('notifications', () => {
  it('needs a signed-in user', async () => {
    expect((await client(ctx.app).get('/api/notifications')).status).toBe(401);
  });

  it('follows an order from payment to delivery, and an admin can ship a parcel', async () => {
    const address = { fullName: 'Bell Tester', phone: '03001234567', line1: '1 Test St', city: 'Karachi', state: 'Sindh', postalCode: '75500', country: 'Pakistan' };
    const addressId = (await shopper.post('/api/account/addresses', address)).body.id;
    await shopper.post('/api/cart/items', { variantId: variant.id, quantity: 1 });
    const { orderId } = (await shopper.post('/api/orders', { addressId, shippingMethod: 'STANDARD', payment: { method: 'CARD', card: CARD_OK } })).body;
    expect(await titles(shopper)).toEqual(['Order confirmed']);
    expect(await titles(seller)).toContain('New order to ship');
    const order = (await admin.get(`/api/admin/orders/${orderId}`)).body;
    const shipment = order.shipments[0].id;
    expect((await shopper.post(`/api/admin/shipments/${shipment}/ship`)).status).toBe(403);
    expect((await admin.post(`/api/admin/shipments/${shipment}/ship`)).status).toBe(204);
    expect((await admin.post(`/api/admin/shipments/${shipment}/ship`)).status).toBe(422);
    for (let i = 0; i < 3; i++) await admin.post(`/api/admin/shipments/${shipment}/advance`);
    expect(await titles(shopper)).toEqual(['Order delivered', 'Your parcel is on its way', 'Order confirmed']);
  });

  it('counts unread messages and marks only your own as read', async () => {
    expect((await shopper.get('/api/notifications/unread-count')).body).toEqual({ unread: 3 });
    const [first] = (await shopper.get('/api/notifications')).body.items;
    await seller.post('/api/notifications/read', { ids: [first.id] });
    expect((await shopper.get('/api/notifications/unread-count')).body.unread).toBe(3);
    await shopper.post('/api/notifications/read', { ids: [first.id] });
    expect((await shopper.get('/api/notifications/unread-count')).body.unread).toBe(2);
    await shopper.post('/api/notifications/read', {});
    expect((await shopper.get('/api/notifications/unread-count')).body.unread).toBe(0);
  });

  it('tells the shopper about support replies and return decisions', async () => {
    const ticket = (await shopper.post('/api/support/tickets', { subject: 'Where is it', category: 'ORDER', message: 'Hello there' })).body;
    await admin.post(`/api/admin/tickets/${ticket.id}/messages`, { body: 'On its way' });
    expect((await titles(shopper))[0]).toBe('Support replied to you');
    const order = (await shopper.get('/api/orders')).body.items[0];
    const ret = await shopper.post(`/api/returns/orders/${order.id}`, { items: [{ orderItemId: order.items[0].id, quantity: 1 }], reason: 'Changed my mind' });
    expect(await titles(seller)).toContain('Return requested');
    await seller.post(`/api/seller/returns/${ret.body.id}/decision`, { approve: true });
    expect((await titles(shopper))[0]).toBe('Refund issued');
  });

  it('announces a price drop to wishlists, but not a price rise', async () => {
    await shopper.put(`/api/wishlist/${variant.productId}`);
    const before = (await titles(shopper)).length;
    await seller.patch(`/api/seller/variants/${variant.id}/price`, { price: variant.price + 100, compareAtPrice: null });
    expect((await titles(shopper)).length).toBe(before);
    await seller.patch(`/api/seller/variants/${variant.id}/price`, { price: 100, compareAtPrice: null });
    expect((await titles(shopper))[0]).toBe('Price drop on your wishlist');
  });
});

describe('following a store', () => {
  it('counts each follower once and announces new items to followers', async () => {
    const count = async () => (await shopper.get(`/api/catalog/stores/${storeSlug}`)).body;
    const before = (await count()).followers;
    expect((await client(ctx.app).put(`/api/stores/${storeId}/follow`)).status).toBe(401);
    await Promise.all([1, 2, 3].map(() => shopper.put(`/api/stores/${storeId}/follow`)));
    expect(await count()).toMatchObject({ followers: before + 1, following: true });
    const [{ id: categoryId }] = await queryRows<{ id: number }>(ctx.db, sql`SELECT id FROM categories LIMIT 1`);
    await seller.post('/api/seller/products', { title: 'Follower Only Scarf', description: 'A scarf for the follow test.', categoryId, images: ['/static/a.png'],
      tags: [], freeShipping: true, status: 'ACTIVE', variants: [{ sku: 'FOLLOW-1', attributes: {}, price: 900, stock: 3 }] });
    expect((await titles(shopper))[0]).toMatch(/^New from /);
    await shopper.del(`/api/stores/${storeId}/follow`);
    await shopper.del(`/api/stores/${storeId}/follow`);
    expect(await count()).toMatchObject({ followers: before, following: false });
    expect((await shopper.put('/api/stores/999999/follow')).status).toBe(404);
  });
});
