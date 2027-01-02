import type { OrderDTO, OrderStatus, Paginated } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../core/errors';
import { paginate, type PageRequest } from '../../core/pagination';
import type { UnitOfWork } from '../../db/transaction';
import type { ProductRepository } from '../catalog/product.repository';
import type { CouponRepository } from '../promotions/coupon.repository';
import type { ReviewRepository } from '../reviews/review.repository';
import type { SellerRepository } from '../sellers/seller.repository';
import type { InventoryService } from './inventory.service';
import type { Notifier } from '../notifications/notification.service';
import type { OrderAggregate, OrderListFilter, OrderRepository } from './order.repository';
import { toOrderDTO } from './order.presenter';
import { OrderStatusPolicy } from './orderStatusPolicy';
import type { PaymentService } from './payment.service';
import { inSequence } from '../../db/sql';

/** Buyer tabs on "Your orders" map onto order statuses. */
export const ORDER_TABS: Record<string, OrderStatus[]> = {
  unpaid: ['PENDING_PAYMENT'],
  processing: ['AWAITING_SHIPMENT'],
  shipped: ['SHIPPED'],
  delivered: ['DELIVERED'],
  cancelled: ['CANCELLED', 'REFUNDED'],
};

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly products: ProductRepository,
    private readonly sellers: SellerRepository,
    private readonly reviews: ReviewRepository,
    private readonly coupons: CouponRepository,
    private readonly inventory: InventoryService,
    private readonly payments: PaymentService,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly returnWindowDays: number,
    private readonly notifier: Notifier,
  ) {}

  async present(aggs: OrderAggregate[]): Promise<OrderDTO[]> {
    const sellerIds = [...new Set(aggs.flatMap((a) => a.shipments.map((s) => s.sellerId)))];
    const productIds = [...new Set(aggs.flatMap((a) => a.items.map((i) => i.productId)))];
    const ctx = {
      sellerNames: new Map(await inSequence(sellerIds, async (id) => [id, (await this.sellers.findById(id))?.storeName ?? 'Seller'])),
      productSlugs: new Map((await this.products.findWithSellerByIds(productIds)).map((p) => [p.id, p.slug])),
      reviewedItemIds: await this.reviews.reviewedOrderItemIds(aggs.flatMap((a) => a.items.map((i) => i.id))),
      returnWindowDays: this.returnWindowDays,
      now: this.clock.now(),
    };
    return aggs.map((a) => toOrderDTO(a, ctx));
  }

  async list(filter: OrderListFilter, page: PageRequest): Promise<Paginated<OrderDTO>> {
    const { ids, total } = await this.orders.list(filter, page);
    return paginate(await this.present(await this.orders.aggregates(ids)), total, page);
  }

  async listForUser(userId: number, tab: string | undefined, q: string | undefined, page: PageRequest): Promise<Paginated<OrderDTO>> {
    return await this.list({ userId, statuses: tab ? ORDER_TABS[tab] : undefined, q }, page);
  }

  async detail(orderId: number, viewer: { id: number; role: string }): Promise<OrderDTO> {
    const agg = await this.orders.aggregate(orderId);
    if (!agg) throw new NotFoundError('Order');
    if (agg.order.userId !== viewer.id && viewer.role !== 'ADMIN') throw new ForbiddenError();
    return (await this.present([agg]))[0];
  }

  /** Cancels before shipment: releases stock, frees the coupon and refunds anything captured. */
  async cancel(orderId: number, actor: { id: number; isAdmin: boolean }, reason = 'Cancelled by buyer', onlyIfUnpaid = false): Promise<OrderDTO> {
    await this.uow.run(async () => {
      await this.orders.lockOrder(orderId);
      const agg = await this.orders.aggregate(orderId);
      if (!agg) throw new NotFoundError('Order');
      if (!actor.isAdmin && agg.order.userId !== actor.id) throw new ForbiddenError();
      if (onlyIfUnpaid && agg.order.status !== 'PENDING_PAYMENT') return; // paid or cancelled in the meantime
      if (!OrderStatusPolicy.canCancel(agg.order.status, agg.shipments.map((s) => s.status))) {
        throw new BusinessRuleError('This order can no longer be cancelled because it has shipped', 'NOT_CANCELLABLE');
      }
      await this.inventory.release(agg.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, flashDealId: i.flashDealId })), 'ORDER_CANCELLED', orderId);
      if (agg.order.couponId) await this.coupons.incrementUsed(agg.order.couponId, -1);
      if (agg.order.paymentStatus === 'PAID') {
        await this.payments.refund(orderId, agg.order.total - agg.order.refundedAmount, 'ORIGINAL', reason);
        for (const i of agg.items) await this.products.incrementSold(i.productId, -i.quantity);
      } else if (agg.order.paymentStatus === 'COD_PENDING') {
        for (const i of agg.items) await this.products.incrementSold(i.productId, -i.quantity);
      }
      for (const s of agg.shipments) await this.orders.updateShipment(s.id, { status: 'CANCELLED' });
      if (actor.id !== agg.order.userId) await this.notifier.notify(agg.order.userId, { type: 'ORDER', title: 'Order cancelled', body: `Order ${agg.order.orderNumber}: ${reason}.`, link: `/account/orders/${orderId}` });
      await this.orders.update(orderId, {
        status: 'CANCELLED', cancelledAt: this.clock.now().toISOString(),
        paymentStatus: agg.order.paymentStatus === 'PAID' ? 'REFUNDED' : agg.order.paymentStatus === 'COD_PENDING' || agg.order.paymentStatus === 'FAILED' ? 'UNPAID' : agg.order.paymentStatus,
      });
    });
    return (await this.present([(await this.orders.aggregate(orderId))!]))[0];
  }

  /** Background job: unpaid orders older than the payment window are cancelled and restocked. */
  async expireUnpaid(maxAgeMinutes: number): Promise<number> {
    const cutoff = new Date(this.clock.now().getTime() - maxAgeMinutes * 60_000).toISOString();
    const ids = await this.orders.expiredUnpaid(cutoff);
    let expired = 0;
    for (const id of ids) {
      const order = await this.cancel(id, { id: 0, isAdmin: true }, 'Payment window expired', true);
      if (order.status === 'CANCELLED') expired++;
    }
    return expired;
  }
}
