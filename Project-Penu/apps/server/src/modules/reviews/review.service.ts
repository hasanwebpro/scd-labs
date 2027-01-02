import type { Paginated, ReviewDTO } from '@temo/shared';
import { BusinessRuleError, ConflictError, ForbiddenError, NotFoundError } from '../../core/errors';
import { paginate, type PageRequest } from '../../core/pagination';
import type { UnitOfWork } from '../../db/transaction';
import type { ProductRepository } from '../catalog/product.repository';
import type { OrderRepository } from '../orders/order.repository';
import type { SellerRepository } from '../sellers/seller.repository';
import type { ReviewRepository, ReviewRow } from './review.repository';

const maskName = (name: string) => (name.length <= 2 ? name : `${name[0]}${'*'.repeat(Math.min(4, name.length - 2))}${name[name.length - 1]}`);

export const toReviewDTO = (r: ReviewRow): ReviewDTO => ({
  id: r.id, productId: r.productId, rating: r.rating, body: r.body, userName: maskName(r.userName), variantLabel: r.variantLabel,
  verified: r.orderItemId !== null, helpfulCount: r.helpfulCount, createdAt: r.createdAt,
});

/** Only buyers whose item was delivered may review it — every review is a verified purchase. */
export class ReviewService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly orders: OrderRepository,
    private readonly products: ProductRepository,
    private readonly sellers: SellerRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async list(productId: number, filter: { rating?: number; sort: 'recent' | 'helpful' }, page: PageRequest): Promise<Paginated<ReviewDTO>> {
    const { items, total } = await this.reviews.listForProduct(productId, filter, page);
    return paginate(items.map(toReviewDTO), total, page);
  }

  async create(userId: number, input: { orderItemId: number; rating: number; body: string }): Promise<void> {
    await this.uow.run(async () => {
      const item = await this.orders.findItem(input.orderItemId);
      if (!item) throw new NotFoundError('Order item');
      const order = (await this.orders.findById(item.orderId))!;
      if (order.userId !== userId) throw new ForbiddenError();
      const shipment = item.shipmentId ? await this.orders.findShipment(item.shipmentId) : undefined;
      if (shipment?.status !== 'DELIVERED') throw new BusinessRuleError('You can review an item once it has been delivered', 'NOT_DELIVERED');
      if ((await this.reviews.reviewedOrderItemIds([item.id])).size) throw new ConflictError('You already reviewed this item');
      await this.reviews.create({ productId: item.productId, userId, orderItemId: item.id, rating: input.rating, body: input.body, variantLabel: item.variantLabel });
      await this.products.refreshRating(item.productId);
      await this.sellers.refreshRating(item.sellerId);
    });
  }

  async markHelpful(id: number): Promise<void> { if (!await this.reviews.markHelpful(id)) throw new NotFoundError('Review'); }
}
