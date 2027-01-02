import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StoreUnavailableError, type StoreClient } from '../src/modules/imports/storeClient';
import { queryRows } from '../src/db/sql';
import * as pages from './fixtures/stores';
import { CARD_OK, client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
let admin: ReturnType<typeof client>;
let shopper: ReturnType<typeof client>;
let categoryId: number;
let answer: (url: string) => string;
let asked: string[] = [];
const storeClient: StoreClient = { get: async (url) => { asked.push(url); return answer(url); } };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

beforeAll(async () => {
  ctx = await setupApp({ storeClient, imageFetcher: { fetch: async (url) => (url.includes('missing') ? null : PNG) } });
  [admin, shopper] = [client(ctx.app), client(ctx.app)];
  await login(admin, 'admin@temo.test', 'Admin123!');
  await shopper.post('/api/auth/register', { name: 'Import Buyer', email: 'importbuyer@test.dev', password: 'Passw0rd!' });
  [{ id: categoryId }] = await queryRows<{ id: number }>(ctx.db, sql`SELECT id FROM categories WHERE slug = 'electronics'`);
});
beforeEach(() => { asked = []; answer = () => pages.darazSearch(); });
afterAll(() => ctx.close());

const search = async (q: string, store = 'daraz') => (await admin.get(`/api/admin/import/search?store=${store}&q=${encodeURIComponent(q)}`));
const importItems = (items: object[], extra: object = {}) => admin.post('/api/admin/import', { items, categoryId, markupPercent: 25, stock: 7, ...extra });

describe('importing from other stores', () => {
  it('is for administrators only', async () => {
    for (const c of [client(ctx.app), shopper]) {
      expect([401, 403]).toContain((await c.get('/api/admin/import/search?store=daraz&q=x')).status);
      expect([401, 403]).toContain((await c.post('/api/admin/import', { items: [] })).status);
    }
  });

  it('lists the stores and checks the request', async () => {
    const { items } = (await admin.get('/api/admin/import/stores')).body;
    expect(items.map((s: { key: string }) => s.key)).toEqual(expect.arrayContaining(['daraz', 'outfitters', 'priceoye']));
    expect((await search('x', 'amazon')).status).toBe(400);
    expect((await search('  ')).status).toBe(400);
    expect((await search('phone', 'priceoye')).status).toBe(422); // link only
  });

  it('shows live results and asks the store once for the same search', async () => {
    const res = await search('headphones');
    expect(res.body).toMatchObject({ mode: 'live', notice: null, page: 1 });
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0].importedProductId).toBeNull();
    await search('headphones');
    expect(asked).toHaveLength(1);
  });

  it('falls back to labelled sample products when the store cannot be reached', async () => {
    answer = () => { throw new StoreUnavailableError('Daraz.pk', 'it did not answer'); };
    const res = await search('watch');
    expect(res.body.mode).toBe('sample');
    expect(res.body.notice).toMatch(/Daraz\.pk.*sample/i);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items.every((i: { isSample: boolean }) => i.isSample)).toBe(true);
    expect((await search('zzzz-nothing-like-this')).body.items.length).toBeGreaterThan(0); // a demo never dead-ends
  });

  it('reads one product from a pasted link, and only from the known stores', async () => {
    answer = () => pages.darazProduct;
    const ok = await admin.post('/api/admin/import/preview', { url: ' https://www.daraz.pk/products/steel-kettle-i4242-s9.html ' });
    expect(ok.body).toMatchObject({ title: 'Steel Kettle 1.8L', pricePkr: 3000, sourceName: 'Daraz.pk' });
    asked = [];
    for (const url of ['http://www.daraz.pk/products/a-i1.html', 'https://evil.example/p', 'https://daraz.pk.evil.example/p', 'https://user:pw@www.daraz.pk/p', 'https://127.0.0.1/p', 'https://www.daraz.pk:8443/p', 'file:///etc/passwd', 'nonsense']) {
      expect((await admin.post('/api/admin/import/preview', { url })).status, url).toBe(400);
    }
    expect(asked).toEqual([]);
    answer = () => pages.darazBlocked;
    expect((await admin.post('/api/admin/import/preview', { url: 'https://www.daraz.pk/products/b-i2.html' })).status).toBe(502);
  });

  it('imports chosen items once, priced with the markup, with a local copy of the picture', async () => {
    const { items } = (await search('headphones')).body;
    const res = await importItems(items);
    expect(res.status).toBe(201);
    expect(res.body.created).toHaveLength(2);
    const p = (await client(ctx.app).get(`/api/catalog/products/${res.body.created[0].slug}`)).body;
    expect(p).toMatchObject({ title: 'Wireless Headphones Model 1 & Case', price: 1250, compareAtPrice: 2500, stock: 7, sellerName: 'Penu Imports', reviewCount: 0,
      source: { name: 'Daraz.pk', url: 'https://www.daraz.pk/products/headphones-i900000-s1.html', isSample: false } });
    expect(p.source.pricePkr).toBeUndefined(); // shoppers do not see what we paid
    expect(p.images[0]).toMatch(/^\/uploads\/[\w-]+\.png$/);
    const again = await importItems(items);
    expect(again.body).toMatchObject({ created: [], skipped: [{ reason: 'Already imported' }, { reason: 'Already imported' }] });
    expect((await search('headphones')).body.items[0].importedProductId).toBe(res.body.created[0].productId);
    const log = await queryRows<{ c: number }>(ctx.db, sql`SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'PRODUCT_IMPORTED'`);
    expect(log[0].c).toBe(2);
  });

  it('keeps the remote picture when it cannot be copied, and survives two admins importing at once', async () => {
    const base = (await search('headphones')).body.items[0];
    const item = { ...base, externalId: '777', url: 'https://www.daraz.pk/products/z-i777.html', images: ['https://static-01.daraz.pk/missing.jpg'] };
    const results = await Promise.all([importItems([item]), importItems([item])]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    const created = results.flatMap((r) => r.body.created);
    expect(created).toHaveLength(1);
    const p = (await admin.get(`/api/admin/products/${created[0].productId}`)).body;
    expect(p.images).toEqual(['https://static-01.daraz.pk/missing.jpg']);
  });

  it('refuses edited items that point somewhere else, or senseless numbers', async () => {
    const base = (await search('headphones')).body.items[0];
    expect((await importItems([{ ...base, url: 'https://evil.example/x' }])).status).toBe(400);
    expect((await importItems([{ ...base, images: ['http://insecure.example/a.jpg'] }])).status).toBe(400);
    expect((await importItems([{ ...base, pricePkr: 0 }])).status).toBe(400);
    expect((await importItems([base], { markupPercent: -5 })).status).toBe(400);
    expect((await importItems([])).status).toBe(400);
    expect((await importItems([{ ...base, externalId: '1234' }], { categoryId: 999999 })).status).toBe(422);
  });

  it('sells an imported item through the normal cart, payment and delivery', async () => {
    const { items } = (await admin.get('/api/admin/import/products')).body;
    const imported = items.find((i: { title: string }) => i.title.includes('Model 1'));
    expect(imported).toMatchObject({ pricePkr: 2800, markupPercent: 25, price: 1250, sourceName: 'Daraz.pk' });
    const detail = (await shopper.get(`/api/catalog/products/${imported.slug}`)).body;
    await shopper.post('/api/cart/items', { variantId: detail.variants[0].id, quantity: 2 });
    const address = { fullName: 'Import Buyer', phone: '03001234567', line1: '5 Clifton Rd', city: 'Karachi', state: 'Sindh', postalCode: '75600', country: 'Pakistan' };
    const addressId = (await shopper.post('/api/account/addresses', address)).body.id;
    const placed = await shopper.post('/api/orders', { addressId, shippingMethod: 'STANDARD', payment: { method: 'CARD', card: CARD_OK } });
    expect(placed.body.payment.status).toBe('SUCCEEDED');
    const order = (await admin.get(`/api/admin/orders/${placed.body.orderId}`)).body;
    expect(order.total).toBe(2500);
    await admin.post(`/api/admin/shipments/${order.shipments[0].id}/ship`);
    for (let i = 0; i < 3; i++) await admin.post(`/api/admin/shipments/${order.shipments[0].id}/advance`);
    expect((await shopper.get(`/api/orders/${order.id}`)).body.status).toBe('DELIVERED');
    expect((await shopper.get(`/api/catalog/products/${imported.slug}`)).body.stock).toBe(5);
  });

  it('refreshes the price and stock from the source', async () => {
    answer = () => pages.darazProduct;
    const preview = (await admin.post('/api/admin/import/preview', { url: 'https://www.daraz.pk/products/steel-kettle-i4242-s9.html' })).body;
    const id = (await importItems([preview])).body.created[0].productId;
    answer = () => pages.darazProduct.replace('"value":3000', '"value":2800');
    expect((await admin.post(`/api/admin/import/products/${id}/refresh`)).body).toMatchObject({ pricePkr: 2800, price: 1250, stock: 7 });
    answer = () => pages.darazProduct.replace('"stock":5', '"stock":0');
    expect((await admin.post(`/api/admin/import/products/${id}/refresh`)).body).toMatchObject({ pricePkr: 3000, stock: 0 });
    answer = () => pages.darazBlocked;
    expect((await admin.post(`/api/admin/import/products/${id}/refresh`)).status).toBe(502);
    expect((await admin.post('/api/admin/import/products/1/refresh')).status).toBe(404);
  });

  it('sample items can be imported and bought but have no live price to refresh', async () => {
    answer = () => { throw new StoreUnavailableError('Daraz.pk', 'offline'); };
    const [item] = (await search('kettle')).body.items;
    const res = await importItems([item]);
    expect(res.body.created).toHaveLength(1);
    expect((await admin.get(`/api/admin/products/${res.body.created[0].productId}`)).body.source.isSample).toBe(true);
    expect((await admin.post(`/api/admin/import/products/${res.body.created[0].productId}/refresh`)).status).toBe(422);
  });
});
