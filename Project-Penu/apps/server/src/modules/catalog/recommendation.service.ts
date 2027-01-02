import type { Paginated, ProductCardDTO } from '@temo/shared';
import type { Clock } from '../../core/clock';
import type { ActivityRepository } from './activity.repository';
import type { ProductCardAssembler } from './productCardAssembler';
import type { ProductRepository } from './product.repository';

export interface FeedRequest { userId: number | null; categoryIds?: number[]; page: number; pageSize: number }

/** Strategy for building a product feed. */
export interface FeedStrategy { supports(req: FeedRequest): Promise<boolean>; ids(req: FeedRequest): Promise<{ ids: number[]; total: number }> }

/** Trending: best sellers weighted by rating volume (cold start / guests). */
export class TrendingFeedStrategy implements FeedStrategy {
  constructor(private readonly products: ProductRepository, private readonly clock: Clock) {}
  async supports() { return true; }
  async ids(req: FeedRequest) {
    return await this.products.search({ categoryIds: req.categoryIds, sort: 'relevance', page: req.page, pageSize: req.pageSize, publicOnly: true },
      this.clock.now().toISOString());
  }
}

/**
 * Personalised: boosts categories the shopper interacted with (views, wishlist, cart, orders),
 * then falls back to popularity — a lightweight content-based recommender.
 */
export class PersonalizedFeedStrategy implements FeedStrategy {
  constructor(private readonly products: ProductRepository, private readonly activity: ActivityRepository, private readonly clock: Clock) {}
  async supports(req: FeedRequest) { return !!req.userId && (await this.activity.categoryAffinity(req.userId)).length > 0; }
  async ids(req: FeedRequest) {
    const affinity = await this.activity.categoryAffinity(req.userId!);
    return await this.products.search({ categoryIds: req.categoryIds, sort: 'relevance', categoryWeights: affinity, page: req.page, pageSize: req.pageSize, publicOnly: true },
      this.clock.now().toISOString());
  }
}

export class RecommendationService {
  constructor(
    private readonly strategies: FeedStrategy[], // ordered by priority
    private readonly products: ProductRepository,
    private readonly assembler: ProductCardAssembler,
    private readonly clock: Clock,
  ) {}

  async feed(req: FeedRequest): Promise<Paginated<ProductCardDTO>> {
    let strategy = this.strategies[this.strategies.length - 1]; // the fallback
    for (const candidate of this.strategies) if (await candidate.supports(req)) { strategy = candidate; break; }
    return await this.assembler.page(await strategy.ids(req), req.page, req.pageSize);
  }

  async similar(productId: number, limit = 12): Promise<ProductCardDTO[]> {
    const p = await this.products.findById(productId);
    if (!p) return [];
    const ids = (await this.products.search({ categoryIds: [p.categoryId], sort: 'relevance', page: 1, pageSize: limit, publicOnly: true, excludeIds: [p.id] },
      this.clock.now().toISOString())).ids;
    return await this.assembler.cards(ids);
  }
}
