import { ValidationError } from '../../../core/errors';
import { StoreUnavailableError, type StoreClient } from '../storeClient';
import { pictures, plainText, readRupees } from '../importPricing';
import { higher, parseJson, type ExternalProduct, type ProductSource, type SourcePage } from './productSource';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Stores built on Shopify, through Shopify's documented storefront endpoints: predictive search and product.js. */
export class ShopifySource implements ProductSource {
  constructor(private readonly store: { key: string; name: string; host: string }, private readonly client: StoreClient) {}

  async search(query: string, page = 1): Promise<SourcePage> {
    if (page > 1) return { items: [], hasMore: false }; // this endpoint has one page of at most 10
    const params = new URLSearchParams({ q: query, 'resources[type]': 'product', 'resources[limit]': '10' });
    const found = parseJson(await this.client.get(`https://${this.store.host}/search/suggest.json?${params}`), this.store.name)?.resources?.results?.products;
    if (!Array.isArray(found)) throw new StoreUnavailableError(this.store.name, 'it did not send product data');
    const items = found.map((p: any) => this.build(p, [p.image, p.featured_image?.url], p.body, readRupees(p.price), readRupees(p.compare_at_price_max)));
    return { items: items.filter((i): i is ExternalProduct => !!i), hasMore: false };
  }

  async product(url: URL): Promise<ExternalProduct> {
    const handle = /\/products\/([^/]+?)(?:\.js(?:on)?)?\/?$/.exec(url.pathname)?.[1];
    if (!handle) throw new ValidationError(`This is not a ${this.store.name} product link`);
    const p = parseJson(await this.client.get(`https://${this.store.host}/products/${handle}.js`), this.store.name);
    const item = this.build(p, p?.images ?? [], p?.description, readRupees(Number(p?.price) / 100), readRupees(Number(p?.compare_at_price) / 100));
    if (!item) throw new StoreUnavailableError(this.store.name, 'the product has no price or picture');
    return item;
  }

  private build(p: any, images: unknown[], body: unknown, price: number | null, original: number | null): ExternalProduct | null {
    const photos = pictures(images);
    if (!p?.handle || !p.title || !price || !photos.length) return null;
    return {
      source: this.store.key, externalId: String(p.handle).slice(0, 120), title: plainText(p.title, 300), url: `https://${this.store.host}/products/${p.handle}`, images: photos,
      pricePkr: price, originalPricePkr: higher(original, price), rating: null, reviewCount: null, sellerName: p.vendor ? plainText(p.vendor, 120) : null,
      description: plainText(body), inStock: p.available !== false, isSample: false,
    };
  }
}
