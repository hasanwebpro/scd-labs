import { StoreUnavailableError, type StoreClient } from '../storeClient';
import { httpsUrl, pictures, plainText, readRupees } from '../importPricing';
import { embeddedJson, higher, numberOrNull, type ExternalProduct, type ProductSource, type SourcePage } from './productSource';
import { publishedProduct } from './pageSource';

const NAME = 'Daraz.pk';
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Daraz has no public product API, so this reads the data its own search and product pages load. */
export class DarazSource implements ProductSource {
  constructor(private readonly client: StoreClient) {}

  async search(query: string, page: number): Promise<SourcePage> {
    const body = await this.client.get(`https://www.daraz.pk/catalog/?${new URLSearchParams({ ajax: 'true', page: String(page), q: query })}`);
    let data: any;
    try { data = JSON.parse(body); } catch { data = embeddedJson(body, /window\.pageData\s*=\s*\{/); }
    if (!data?.mods) throw new StoreUnavailableError(NAME, 'it asked for a human check or changed its pages');
    const items = ((data.mods.listItems ?? []) as any[]).map((i) => this.fromSearch(i)).filter((i): i is ExternalProduct => !!i);
    const info = data.mainInfo ?? {};
    return { items, hasMore: page * (Number(info.pageSize) || 40) < (Number(info.totalResults) || 0) };
  }

  private fromSearch(i: any): ExternalProduct | null {
    const price = readRupees(i.price) ?? readRupees(i.priceShow);
    const link = httpsUrl(i.itemUrl ?? i.productUrl);
    const images = pictures([i.image, ...(i.thumbs ?? []).map((t: any) => t?.image)]);
    const id = String(i.itemId ?? i.nid ?? '');
    if (!price || !link || !id || !images.length || !i.name) return null;
    return {
      source: 'daraz', externalId: id, title: plainText(i.name, 300), url: link.split('?')[0], images, pricePkr: price, originalPricePkr: higher(readRupees(i.originalPrice), price),
      rating: numberOrNull(i.ratingScore), reviewCount: numberOrNull(i.review), sellerName: i.sellerName ? plainText(i.sellerName, 120) : null,
      description: plainText((Array.isArray(i.description) ? i.description : []).join('<br>')), inStock: i.inStock !== false, isSample: false,
    };
  }

  async product(url: URL): Promise<ExternalProduct> {
    const link = `https://www.daraz.pk${url.pathname}`;
    const html = await this.client.get(link);
    const externalId = /-i(\d+)/.exec(url.pathname)?.[1] ?? url.pathname.slice(0, 120);
    const f = embeddedJson(html, /__moduleData__\s*=\s*\{/)?.data?.root?.fields;
    const sku = f?.skuInfos?.['0'] ?? Object.values(f?.skuInfos ?? {})[0] as any;
    const price = readRupees(sku?.price?.salePrice?.value ?? sku?.price?.salePrice?.text);
    const images = pictures([...(f?.skuGalleries?.['0'] ?? []).map((g: any) => g?.src ?? g?.poster), sku?.image]);
    if (f?.product?.title && price && images.length) {
      return {
        source: 'daraz', externalId, title: plainText(f.product.title, 300), url: link, images, pricePkr: price, originalPricePkr: higher(readRupees(sku.price.originalPrice?.value), price),
        rating: numberOrNull(f.review?.ratings?.average), reviewCount: numberOrNull(f.review?.ratings?.rateCount), sellerName: f.seller?.name ? plainText(f.seller.name, 120) : null,
        description: plainText(f.product.highlights || f.product.desc), inStock: sku.stock === undefined || Number(sku.stock) > 0, isSample: false,
      };
    }
    return { ...publishedProduct(html, NAME), source: 'daraz', externalId, url: link };
  }
}
