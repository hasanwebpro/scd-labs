import { describe, expect, it } from 'vitest';
import { plainText, readRupees, sellingPriceCents } from '../src/modules/imports/importPricing';
import { DarazSource } from '../src/modules/imports/sources/darazSource';
import { PageSource } from '../src/modules/imports/sources/pageSource';
import { ShopifySource } from '../src/modules/imports/sources/shopifySource';
import type { StoreClient } from '../src/modules/imports/storeClient';
import * as pages from './fixtures/stores';

const answers = (body: string, seen: string[] = []): StoreClient => ({ get: async (url) => { seen.push(url); return body; } });

describe('money', () => {
  it('reads rupees however the store writes them', () => {
    expect(['Rs. 2,800', '1499.0', 'PKR 54,999.00', '3,250', 990, 'Rs.1,299 - Rs.2,000'].map(readRupees)).toEqual([2800, 1499, 54999, 3250, 990, 1299]);
    expect(['', 'free', null, undefined, 0, -5, NaN].map(readRupees)).toEqual(Array(7).fill(null));
  });
  it('adds the markup and rounds up to a whole cent, never to zero', () => {
    expect(sellingPriceCents(2800, 0, 280)).toBe(1000);
    expect(sellingPriceCents(2800, 25, 280)).toBe(1250);
    expect(sellingPriceCents(1, 0, 280)).toBe(1);
    expect(sellingPriceCents(1000, 10, 277)).toBe(398);
  });
  it('turns store HTML into plain text', () => {
    expect(plainText('<ul><li>Fast&nbsp;boil</li><li>Tom &amp; Co</li></ul><script>alert(1)</script>')).toBe('Fast boil\nTom & Co');
    expect(plainText('&lt;img src=x onerror=alert(1)&gt;')).not.toContain('<img');
  });
});

describe('Daraz', () => {
  it('reads search results', async () => {
    const seen: string[] = [];
    const res = await new DarazSource(answers(pages.darazSearch(), seen)).search('head phones', 2);
    expect(seen).toEqual(['https://www.daraz.pk/catalog/?ajax=true&page=2&q=head+phones']);
    expect(res.hasMore).toBe(false);
    expect(res.items[0]).toEqual({ source: 'daraz', externalId: '900000', title: 'Wireless Headphones Model 1 & Case', url: 'https://www.daraz.pk/products/headphones-i900000-s1.html',
      images: ['https://static-01.daraz.pk/p/0.jpg'], pricePkr: 2800, originalPricePkr: 5600, rating: 4.5, reviewCount: 120, sellerName: 'Test Audio House',
      description: 'Bluetooth 5.3\n40 hour battery', inStock: true, isSample: false });
    expect(res.items[1].originalPricePkr).toBeNull();
  });
  it('reads results embedded in a page', async () => {
    const { items } = await new DarazSource(answers(pages.darazHtml)).search('kettle', 1);
    expect(items[0]).toMatchObject({ title: 'Embedded Kettle', pricePkr: 3250, images: ['https://static-01.daraz.pk/p/k.jpg'] });
  });
  it('reports a block or an unreadable page instead of inventing results', async () => {
    for (const body of [pages.darazBlocked, '<html>captcha</html>', '']) {
      await expect(new DarazSource(answers(body)).search('x', 1)).rejects.toMatchObject({ code: 'STORE_UNAVAILABLE' });
    }
  });
  it('reads a product page', async () => {
    const p = await new DarazSource(answers(pages.darazProduct)).product(new URL('https://www.daraz.pk/products/steel-kettle-i4242-s9.html?spm=1'));
    expect(p).toMatchObject({ externalId: '4242', title: 'Steel Kettle 1.8L', pricePkr: 3000, originalPricePkr: 4000, sellerName: 'Kettle Shop', rating: 4.2, reviewCount: 31,
      images: ['https://static-01.daraz.pk/p/k1.jpg', 'https://static-01.daraz.pk/p/k2.jpg'], description: 'Fast boil\nAuto off', inStock: true, url: 'https://www.daraz.pk/products/steel-kettle-i4242-s9.html' });
  });
});

describe('Shopify stores', () => {
  const store = { key: 'outfitters', name: 'Outfitters', host: 'outfitters.com.pk' };
  it('reads search results', async () => {
    const seen: string[] = [];
    const { items } = await new ShopifySource(store, answers(pages.shopifySearch, seen)).search('tee', 1);
    expect(seen[0]).toContain('https://outfitters.com.pk/search/suggest.json?q=tee&');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ source: 'outfitters', externalId: 'basic-tee', title: 'Basic Tee', url: 'https://outfitters.com.pk/products/basic-tee', pricePkr: 1990, originalPricePkr: 2490, description: 'Soft cotton tee.', inStock: true });
    expect(items[1]).toMatchObject({ inStock: false, originalPricePkr: null, images: ['https://cdn.shopify.com/s/files/old.jpg'] });
  });
  it('reads a product, whose prices are in paisa', async () => {
    const seen: string[] = [];
    const p = await new ShopifySource(store, answers(pages.shopifyProduct, seen)).product(new URL('https://outfitters.com.pk/collections/men/products/basic-tee?variant=1'));
    expect(seen).toEqual(['https://outfitters.com.pk/products/basic-tee.js']);
    expect(p).toMatchObject({ externalId: 'basic-tee', pricePkr: 1990, originalPricePkr: 2490, images: ['https://cdn.shopify.com/s/files/tee.jpg', 'https://cdn.shopify.com/s/files/tee-back.jpg'] });
  });
  it('refuses a link that is not a product', async () => {
    await expect(new ShopifySource(store, answers('{}')).product(new URL('https://outfitters.com.pk/cart'))).rejects.toMatchObject({ status: 400 });
  });
});

describe('other stores, by link', () => {
  const store = { key: 'priceoye', name: 'PriceOye', host: 'priceoye.pk' };
  it('reads the product data the page publishes', async () => {
    const p = await new PageSource(store, answers(pages.jsonLdPage)).product(new URL('https://priceoye.pk/mobiles/x?ref=1'));
    expect(p).toMatchObject({ externalId: '/mobiles/x', title: 'Phone X 128GB', pricePkr: 54999, rating: 4.7, reviewCount: 88, images: ['https://images.priceoye.pk/x.webp'], inStock: true });
  });
  it('refuses a page priced in another currency or with no product', async () => {
    const usd = pages.jsonLdPage.replace('"PKR"', '"USD"');
    for (const body of [usd, '<html></html>']) await expect(new PageSource(store, answers(body)).product(new URL('https://priceoye.pk/x'))).rejects.toMatchObject({ code: 'STORE_UNAVAILABLE' });
  });
});
