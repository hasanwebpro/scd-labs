import type { Paginated, ProductCardDTO } from '@temo/shared';
import type { Clock } from '../../core/clock';
import type { FlashDealRepository } from '../promotions/flashDeal.repository';
import type { ProductPresenter } from './product.presenter';
import type { ProductRepository } from './product.repository';

/** Loads everything a product card needs (variants + live deals) in a fixed number of queries. */
export class ProductCardAssembler {
  constructor(
    private readonly products: ProductRepository,
    private readonly deals: FlashDealRepository,
    private readonly presenter: ProductPresenter,
    private readonly clock: Clock,
  ) {}

  async cards(ids: number[]): Promise<ProductCardDTO[]> {
    const rows = await this.products.findWithSellerByIds(ids);
    const variants = await this.products.variantsFor(rows.map((r) => r.id));
    const deals = await this.deals.activeForVariants(variants.map((v) => v.id), this.clock.now().toISOString());
    return rows.map((p) => this.presenter.card(p, variants.filter((v) => v.productId === p.id), deals.filter((d) => d.productId === p.id)));
  }

  async page(result: { ids: number[]; total: number }, page: number, pageSize: number): Promise<Paginated<ProductCardDTO>> {
    return { items: await this.cards(result.ids), total: result.total, page, pageSize, totalPages: Math.max(1, Math.ceil(result.total / pageSize)) };
  }
}
