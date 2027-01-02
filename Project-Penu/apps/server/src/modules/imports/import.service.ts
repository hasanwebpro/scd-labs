import crypto from 'node:crypto';
import type { ExternalProductDTO, ImportedProductDTO, ImportProductsInput, ImportResultDTO, ImportSearchDTO, ImportStoreDTO, Paginated } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { AppError, BusinessRuleError, NotFoundError, ValidationError } from '../../core/errors';
import { paginate, type PageRequest } from '../../core/pagination';
import { mysqlErrorCode, type UnitOfWork } from '../../db/transaction';
import { imageTypeOf, type ImageStorage } from '../../infrastructure/storage/imageStorage';
import type { AuditLog } from '../admin/audit.repository';
import type { ProductCardAssembler } from '../catalog/productCardAssembler';
import type { ProductRepository } from '../catalog/product.repository';
import type { SellerRepository, SellerRow } from '../sellers/seller.repository';
import type { SellerProductService } from '../sellers/sellerProduct.service';
import type { ImportRepository, ImportRow } from './import.repository';
import { sellingPriceCents } from './importPricing';
import { isSampleId, sampleProducts } from './sampleProducts';
import type { ExternalProduct, ProductSource, SourcePage } from './sources/productSource';
import { StoreUnavailableError, type ImageFetcher } from './storeClient';
import { STORES, storeForHost, type StoreInfo } from './stores';

export const IMPORT_STORE = { storeName: 'Penu Imports', slug: 'penu-imports', description: 'Products from Pakistani online stores, sold and delivered by Penu.' };
const CACHE_MS = 5 * 60_000;
const DUPLICATE_KEY = 1062;
const nameOf = (key: string) => STORES.find((s) => s.key === key)?.name ?? key;

/**
 * Lists products from other stores in Penu. An administrator searches or pastes a link, picks items and a
 * markup, and each item becomes an ordinary listing of the "Penu Imports" store, bought like any other.
 * Nothing is ordered from the source store.
 */
export class ImportService {
  private readonly cache = new Map<string, { until: number; page: SourcePage }>();

  constructor(
    private readonly sources: ReadonlyMap<string, ProductSource>,
    private readonly imports: ImportRepository,
    private readonly products: ProductRepository,
    private readonly listings: SellerProductService,
    private readonly assembler: ProductCardAssembler,
    private readonly sellers: SellerRepository,
    private readonly images: ImageFetcher,
    private readonly storage: ImageStorage,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly options: { pkrPerUsd: number; live: boolean },
  ) {}

  get pkrPerUsd() { return this.options.pkrPerUsd; }

  stores(): ImportStoreDTO[] {
    return STORES.map((s) => ({ key: s.key, name: s.name, website: `https://${s.host}`, canSearch: !!this.sources.get(s.key)?.search }));
  }

  async search(storeKey: string, query: string, page: number): Promise<ImportSearchDTO> {
    const store = STORES.find((s) => s.key === storeKey);
    if (!store) throw new ValidationError('Choose a store from the list');
    if (!this.sources.get(store.key)?.search) throw new BusinessRuleError(`${store.name} can only be imported by pasting a product link`);
    const answer = (found: SourcePage, mode: 'live' | 'sample', notice: string | null) => this.describe(found.items).then((items) =>
      ({ mode, notice, items, page, hasMore: found.hasMore, pkrPerUsd: this.options.pkrPerUsd }));
    const sample = (why: string) => answer({ items: sampleProducts(store, query), hasMore: false }, 'sample', `${why} Showing sample products instead, so you can still try the import.`);
    if (!this.options.live) return await sample(`Reading ${store.name} is turned off (IMPORT_LIVE=false).`);
    try {
      return await answer(await this.cachedSearch(store, query, page), 'live', null);
    } catch (err) {
      if (!(err instanceof StoreUnavailableError)) throw err;
      return await sample(`${err.message}.`);
    }
  }

  async preview(link: string): Promise<ExternalProductDTO> {
    const { store, url } = this.readLink(link);
    return (await this.describe([await this.sources.get(store.key)!.product(url)]))[0];
  }

  async import(actorId: number, input: ImportProductsInput): Promise<ImportResultDTO> {
    for (const item of input.items) this.checkOrigin(item);
    const seller = await this.importSeller(actorId);
    const result: ImportResultDTO = { created: [], skipped: [] };
    for (const item of input.items) {
      const skip = (reason: string) => { result.skipped.push({ title: item.title, reason }); };
      if (!item.inStock) { skip('Sold out at the source'); continue; }
      if ((await this.imports.findByExternalIds(item.source, [item.externalId])).length) { skip('Already imported'); continue; }
      const pictures = await this.copyPictures(item.images);
      try {
        result.created.push(await this.uow.run(() => this.list(actorId, seller, item, pictures, input)));
      } catch (err) {
        const taken = mysqlErrorCode(err) === DUPLICATE_KEY || (err instanceof AppError && err.code === 'CONFLICT');
        if (!taken) throw err;
        skip('Already imported'); // another administrator imported it a moment ago
      }
    }
    return result;
  }

  async listImported(page: PageRequest): Promise<Paginated<ImportedProductDTO>> {
    const { items, total } = await this.imports.list(page);
    return paginate(await this.present(items), total, page);
  }

  /** Reads the source again and updates our price and availability. */
  async refresh(actorId: number, productId: number): Promise<ImportedProductDTO> {
    const row = await this.imports.find(productId);
    if (!row) throw new NotFoundError('Imported product');
    if (row.isSample) throw new BusinessRuleError('This is a sample item, so it has no live price to check');
    const { store, url } = this.readLink(row.sourceUrl);
    const now = await this.sources.get(store.key)!.product(url);
    const product = (await this.products.findById(productId))!;
    await this.uow.run(async () => {
      const [variant] = await this.products.variantsFor([productId]);
      const price = this.sell(now.pricePkr, row.markupPercent);
      if (price !== variant.price) await this.listings.updatePrice(product.sellerId, variant.id, price, now.originalPricePkr ? this.sell(now.originalPricePkr, row.markupPercent) : null);
      if (!now.inStock && variant.stock > 0) await this.listings.adjustStock(product.sellerId, variant.id, -variant.stock, 'Sold out at the source');
      await this.imports.update(productId, { pricePkr: now.pricePkr, lastCheckedAt: this.clock.now().toISOString() });
      await this.audit.record(actorId, 'IMPORT_REFRESHED', 'product', productId, { from: row.pricePkr, to: now.pricePkr, inStock: now.inStock });
    });
    return (await this.present([(await this.imports.find(productId))!]))[0];
  }

  // ---- helpers ----
  private sell(rupees: number, markupPercent: number) { return sellingPriceCents(rupees, markupPercent, this.options.pkrPerUsd); }

  private readLink(link: string): { store: StoreInfo; url: URL } {
    const url = URL.canParse(link) ? new URL(link) : null;
    const store = url?.protocol === 'https:' && !url.port && !url.username && !url.password ? storeForHost(url.hostname) : undefined;
    if (!url || !store) throw new ValidationError(`Paste an https product link from one of these stores: ${STORES.map((s) => s.name).join(', ')}`);
    return { store, url };
  }

  private checkOrigin(item: { source: string; url: string }) {
    if (this.readLink(item.url).store.key !== item.source) throw new ValidationError('The link does not belong to that store');
  }

  private async cachedSearch(store: StoreInfo, query: string, page: number): Promise<SourcePage> {
    const key = `${store.key}|${page}|${query.toLowerCase()}`;
    const now = this.clock.now().getTime();
    for (const [k, entry] of this.cache) if (entry.until <= now) this.cache.delete(k);
    const hit = this.cache.get(key);
    if (hit) return hit.page;
    const found = await this.sources.get(store.key)!.search!(query, page);
    this.cache.set(key, { until: now + CACHE_MS, page: found });
    return found;
  }

  private async describe(items: ExternalProduct[]): Promise<ExternalProductDTO[]> {
    if (!items.length) return [];
    const known = new Map((await this.imports.findByExternalIds(items[0].source, items.map((i) => i.externalId))).map((r) => [r.externalId, r.productId]));
    return items.map((i) => ({ ...i, sourceName: nameOf(i.source), importedProductId: known.get(i.externalId) ?? null }));
  }

  /** The one store that holds every imported listing. It belongs to the first administrator who imports. */
  private async importSeller(actorId: number): Promise<SellerRow> {
    const existing = await this.sellers.findBySlug(IMPORT_STORE.slug) ?? await this.sellers.findByUserId(actorId);
    if (existing) {
      if (existing.status !== 'ACTIVE') throw new BusinessRuleError(`The store "${existing.storeName}" is not active. Reactivate it under Sellers first.`);
      return existing;
    }
    try {
      return await this.sellers.create({ userId: actorId, ...IMPORT_STORE, status: 'ACTIVE' });
    } catch (err) {
      if (mysqlErrorCode(err) === DUPLICATE_KEY) return (await this.sellers.findBySlug(IMPORT_STORE.slug))!;
      throw err;
    }
  }

  private async list(actorId: number, seller: SellerRow, item: ImportProductsInput['items'][number], images: string[], input: ImportProductsInput) {
    const price = this.sell(item.pricePkr, input.markupPercent);
    const original = item.originalPricePkr && item.originalPricePkr > item.pricePkr ? this.sell(item.originalPricePkr, input.markupPercent) : null;
    const name = nameOf(item.source);
    const product = await this.listings.create(seller.id, {
      title: item.title.length < 5 ? `${item.title} (${name})` : item.title.slice(0, 160), description: item.description.length >= 10 ? item.description : `${item.title}. Imported from ${name}.`,
      categoryId: input.categoryId, images, tags: ['imported', name.toLowerCase().slice(0, 30)], freeShipping: true, status: 'ACTIVE',
      variants: [{ sku: `IMP-${crypto.createHash('sha256').update(`${item.source}|${item.externalId}`).digest('hex').slice(0, 16).toUpperCase()}`, attributes: {}, price, compareAtPrice: original && original > price ? original : null, stock: input.stock }],
    });
    await this.imports.add({
      productId: product.id, source: item.source, externalId: item.externalId, sourceUrl: item.url, sourceSeller: item.sellerName, pricePkr: item.pricePkr,
      markupPercent: input.markupPercent, isSample: isSampleId(item.externalId), lastCheckedAt: this.clock.now().toISOString(),
    });
    await this.audit.record(actorId, 'PRODUCT_IMPORTED', 'product', product.id, { source: item.source, url: item.url, pricePkr: item.pricePkr, markupPercent: input.markupPercent });
    return { productId: product.id, slug: product.slug, title: product.title };
  }

  /** Keeps our own copy of each picture, so listings still work offline or after the source changes. */
  private async copyPictures(urls: string[]): Promise<string[]> {
    return await Promise.all(urls.map(async (url) => {
      if (!url.startsWith('https://')) return url;
      const bytes = await this.images.fetch(url);
      const type = bytes && imageTypeOf(bytes);
      return bytes && type ? this.storage.save(bytes, type) : url;
    }));
  }

  private async present(rows: ImportRow[]): Promise<ImportedProductDTO[]> {
    const cards = new Map((await this.assembler.cards(rows.map((r) => r.productId))).map((c) => [c.id, c]));
    return rows.map((r) => {
      const c = cards.get(r.productId)!;
      return {
        productId: r.productId, slug: c.slug, title: c.title, image: c.image, sourceName: nameOf(r.source), sourceUrl: r.sourceUrl, pricePkr: r.pricePkr, markupPercent: r.markupPercent,
        price: c.price, stock: c.stock, soldCount: c.soldCount, isSample: r.isSample, lastCheckedAt: r.lastCheckedAt,
      };
    });
  }
}
