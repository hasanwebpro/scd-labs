import { type CategoryDTO, type Paginated, type ProductCardDTO, type ProductDetailDTO, type ProductQuery, type SearchSuggestionDTO } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { NotFoundError } from '../../core/errors';
import type { FlashDealRepository } from '../promotions/flashDeal.repository';
import type { SellerRepository } from '../sellers/seller.repository';
import { toSellerDTO } from '../sellers/seller.mapper';
import type { WishlistRepository } from '../wishlist/wishlist.repository';
import type { ActivityRepository } from './activity.repository';
import type { ImportRepository } from '../imports/import.repository';
import { STORES } from '../imports/stores';
import type { CategoryRepository, CategoryRow } from './category.repository';
import type { ProductCardAssembler } from './productCardAssembler';
import type { ProductPresenter } from './product.presenter';
import type { ProductRepository } from './product.repository';

export const toCategoryDTO = (c: CategoryRow): CategoryDTO => ({ id: c.id, name: c.name, slug: c.slug, icon: c.icon, parentId: c.parentId });

/** Read-side use cases of the storefront: browse, search, suggest, product detail. */
export class CatalogService {
  constructor(
    private readonly products: ProductRepository,
    private readonly categories: CategoryRepository,
    private readonly sellers: SellerRepository,
    private readonly deals: FlashDealRepository,
    private readonly wishlist: WishlistRepository,
    private readonly activity: ActivityRepository,
    private readonly assembler: ProductCardAssembler,
    private readonly presenter: ProductPresenter,
    private readonly clock: Clock,
    private readonly imports: ImportRepository,
  ) {}

  async categoryTree(): Promise<CategoryDTO[]> {
    const all = (await this.categories.all()).map(toCategoryDTO);
    const roots = all.filter((c) => !c.parentId);
    return roots.map((r) => ({ ...r, children: all.filter((c) => c.parentId === r.id) }));
  }

  /** A category and all of its descendants (filters on a parent include its children). */
  async categoryIdsFor(slug: string): Promise<number[]> {
    const all = await this.categories.all();
    const root = all.find((c) => c.slug === slug);
    if (!root) throw new NotFoundError('Category');
    const ids = [root.id];
    for (let i = 0; i < ids.length; i++) all.filter((c) => c.parentId === ids[i]).forEach((c) => ids.push(c.id));
    return ids;
  }

  async search(query: ProductQuery, userId: number | null): Promise<Paginated<ProductCardDTO> & { appliedCategory: CategoryDTO | null }> {
    const categoryIds = query.category ? await this.categoryIdsFor(query.category) : undefined;
    const seller = query.seller ? await this.sellers.findBySlug(query.seller) : undefined;
    if (query.seller && !seller) throw new NotFoundError('Store');
    const result = await this.products.search({
      q: query.q, categoryIds, minPrice: query.minPrice, maxPrice: query.maxPrice, minRating: query.minRating,
      freeShipping: query.freeShipping, onSale: query.onSale, sellerId: seller?.id, sort: query.sort,
      page: query.page, pageSize: query.pageSize, publicOnly: true,
    }, this.clock.now().toISOString());
    if (query.q && query.page === 1) await this.activity.logSearch(query.q, userId, result.total);
    const cat = query.category ? await this.categories.findBySlug(query.category) : undefined;
    return { ...await this.assembler.page(result, query.page, query.pageSize), appliedCategory: cat ? toCategoryDTO(cat) : null };
  }

  async suggestions(prefix: string): Promise<SearchSuggestionDTO[]> {
    const q = prefix.trim();
    if (q.length < 1) return [];
    const out: SearchSuggestionDTO[] = (await this.activity.popularSearches(q, 4)).map((t) => ({ type: 'query', label: t, href: `/search?q=${encodeURIComponent(t)}` }));
    const cats = (await this.categories.all()).filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 3);
    out.push(...cats.map((c) => ({ type: 'category' as const, label: c.name, href: `/category/${c.slug}` })));
    const found = await this.products.search({ q, sort: 'relevance', page: 1, pageSize: 6, publicOnly: true }, this.clock.now().toISOString());
    const rows = await this.products.findWithSellerByIds(found.ids);
    out.push(...rows.map((p) => ({ type: 'product' as const, label: p.title, href: `/product/${p.slug}` })));
    const seen = new Set<string>();
    return out.filter((s) => { const k = s.label.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10);
  }

  async productDetail(slugOrId: string, userId: number | null, opts: { includeHidden?: boolean } = {}): Promise<ProductDetailDTO> {
    const row = /^\d+$/.test(slugOrId) ? await this.products.findById(Number(slugOrId)) : await this.products.findBySlug(slugOrId);
    if (!row) throw new NotFoundError('Product');
    const [p] = await this.products.findWithSellerByIds([row.id]);
    const visible = p.status === 'ACTIVE' && p.sellerStatus === 'ACTIVE';
    if (!visible && !opts.includeHidden) throw new NotFoundError('Product');
    const variants = await this.products.variantsFor([p.id]);
    const deals = await this.deals.activeForVariants(variants.map((v) => v.id), this.clock.now().toISOString());
    const category = (await this.categories.findById(p.categoryId))!;
    const seller = (await this.sellers.findById(p.sellerId))!;
    const origin = await this.imports.find(p.id);
    if (userId && visible) await this.activity.recordView(userId, p.id);
    return this.presenter.detail(p, variants, deals, {
      category: toCategoryDTO(category), seller: toSellerDTO(seller), ratingBreakdown: await this.products.ratingBreakdown(p.id),
      inWishlist: userId ? await this.wishlist.has(userId, p.id) : false,
      source: origin ? { name: STORES.find((s) => s.key === origin.source)?.name ?? origin.source, url: origin.sourceUrl, isSample: origin.isSample } : null,
    });
  }

  async recentlyViewed(userId: number): Promise<ProductCardDTO[]> {
    return (await this.assembler.cards(await this.activity.recentViewedProductIds(userId, 24))).filter((c) => c.status === 'ACTIVE');
  }
  async clearRecentlyViewed(userId: number): Promise<void> { await this.activity.clearViews(userId); }
}
