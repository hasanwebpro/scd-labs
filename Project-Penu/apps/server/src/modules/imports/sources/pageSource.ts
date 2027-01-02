import { StoreUnavailableError, type StoreClient } from '../storeClient';
import { pictures, plainText, readRupees } from '../importPricing';
import { numberOrNull, type ExternalProduct, type ProductSource } from './productSource';

/* eslint-disable @typescript-eslint/no-explicit-any */
const list = (v: any): any[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const isProduct = (n: any) => list(n?.['@type']).some((t) => t === 'Product' || t === 'ProductGroup');

/** Most shops publish schema.org product data in their pages for search engines. This reads it. */
export function publishedProduct(html: string, store: string): Omit<ExternalProduct, 'source' | 'externalId' | 'url'> {
  for (const [, block] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: any;
    try { data = JSON.parse(block); } catch { continue; }
    const p = list(data).flatMap((n) => [n, ...list(n?.['@graph'])]).find(isProduct);
    const offer = list(p?.offers)[0];
    const price = readRupees(offer?.price ?? offer?.lowPrice ?? offer?.priceSpecification?.price);
    const images = pictures(list(p?.image).map((i) => i?.url ?? i));
    if (!p?.name || !price || !images.length || (offer.priceCurrency ?? 'PKR') !== 'PKR') continue;
    return {
      title: plainText(p.name, 300), images, pricePkr: price, originalPricePkr: null, rating: numberOrNull(p.aggregateRating?.ratingValue),
      reviewCount: numberOrNull(p.aggregateRating?.reviewCount ?? p.aggregateRating?.ratingCount), sellerName: offer.seller?.name ? plainText(offer.seller.name, 120) : null,
      description: plainText(p.description), inStock: !/OutOfStock|SoldOut|Discontinued/i.test(String(offer.availability ?? '')), isSample: false,
    };
  }
  throw new StoreUnavailableError(store, 'the page has no product with a price in rupees');
}

export class PageSource implements ProductSource {
  constructor(private readonly store: { key: string; name: string; host: string }, private readonly client: StoreClient) {}
  async product(url: URL): Promise<ExternalProduct> {
    const link = `https://${url.hostname}${url.pathname}`;
    return { ...publishedProduct(await this.client.get(link), this.store.name), source: this.store.key, externalId: url.pathname.slice(0, 120), url: link };
  }
}
