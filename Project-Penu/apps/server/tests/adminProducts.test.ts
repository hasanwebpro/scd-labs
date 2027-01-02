import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { queryRows } from '../src/db/sql';
import { client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
let admin: ReturnType<typeof client>;
let sellerId: number;
let categoryId: number;

beforeAll(async () => {
  ctx = await setupApp();
  admin = client(ctx.app);
  await login(admin, 'admin@temo.test', 'Admin123!');
  [{ id: sellerId }] = await queryRows<{ id: number }>(ctx.container.db, sql`SELECT id FROM sellers WHERE status = 'ACTIVE' ORDER BY id LIMIT 1`);
  [{ id: categoryId }] = await queryRows<{ id: number }>(ctx.container.db, sql`SELECT id FROM categories ORDER BY id LIMIT 1`);
});
afterAll(() => ctx.close());

const product = (title: string) => ({
  title, description: 'A warm test blanket used to check admin product management.', categoryId, images: ['https://example.com/a.png'],
  tags: ['blanket'], freeShipping: true, status: 'ACTIVE',
  variants: [{ sku: `ADM-${title.length}-1`, attributes: { Color: 'Red' }, price: 1500, compareAtPrice: null, stock: 4 }],
});

describe('admin product management', () => {
  it('creates, reads and edits a product for a chosen store, and records it', async () => {
    const created = await admin.post('/api/admin/products', { ...product('Admin Test Blanket'), sellerId });
    expect(created.status).toBe(201);
    const read = await admin.get(`/api/admin/products/${created.body.id}`);
    expect(read.body.title).toBe('Admin Test Blanket');
    const variants = read.body.variants.map((v: { id: number; sku: string; attributes: object; price: number; stock: number }) =>
      ({ id: v.id, sku: v.sku, attributes: v.attributes, price: 1800, compareAtPrice: null, stock: 9 }));
    const edited = await admin.put(`/api/admin/products/${created.body.id}`, { ...product('Admin Test Blanket XL'), variants });
    expect(edited.status).toBe(200);
    expect(edited.body.title).toBe('Admin Test Blanket XL');
    expect(edited.body.variants[0]).toMatchObject({ price: 1800, stock: 9 });
    const log = await queryRows<{ action: string }>(ctx.container.db, sql`SELECT action FROM audit_logs WHERE entity_id = ${created.body.id} ORDER BY id`);
    expect(log.map((l) => l.action)).toEqual(['PRODUCT_CREATED', 'PRODUCT_EDITED']);
  });

  it('refuses a missing or unknown store, bad input, and unknown products', async () => {
    expect((await admin.post('/api/admin/products', product('No Store Blanket'))).status).toBe(400);
    expect((await admin.post('/api/admin/products', { ...product('Ghost Store Blanket'), sellerId: 9999 })).status).toBe(422);
    expect((await admin.post('/api/admin/products', { ...product('x'), sellerId })).status).toBe(400);
    expect((await admin.get('/api/admin/products/999999')).status).toBe(404);
  });

  it('lets an admin upload a picture but not a shopper', async () => {
    const shopper = client(ctx.app);
    await login(shopper, 'shopper@temo.test', 'Shopper123!');
    expect((await shopper.post('/api/uploads/images')).status).toBe(403);
    expect((await admin.post('/api/uploads/images')).status).not.toBe(403);
    expect((await shopper.post('/api/admin/products', { ...product('Shopper Blanket'), sellerId })).status).toBe(403);
  });
});
