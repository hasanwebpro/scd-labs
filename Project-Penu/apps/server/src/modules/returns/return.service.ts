import { formatMoney, type Paginated, type RefundDestination, type ReturnDTO, type ReturnStatus } from '@temo/shared';
import { addDays, type Clock } from '../../core/clock';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../core/errors';
import { paginate, type PageRequest } from '../../core/pagination';
import type { UnitOfWork } from '../../db/transaction';
import type { InventoryService } from '../orders/inventory.service';
import type { OrderRepository } from '../orders/order.repository';
import type { PaymentService } from '../orders/payment.service';
import type { Notifier } from '../notifications/notification.service';
import type { ReturnAggregate, ReturnRepository } from './return.repository';

const toReturnDTO = (a: ReturnAggregate): ReturnDTO => ({
  id: a.ret.id, orderId: a.ret.orderId, orderNumber: a.orderNumber, userId: a.ret.userId, customerName: a.customerName, status: a.ret.status,
  reason: a.ret.reason, details: a.ret.details, refundDestination: a.ret.refundDestination, refundAmount: a.ret.refundAmount,
  decisionNote: a.ret.decisionNote, createdAt: a.ret.createdAt, resolvedAt: a.ret.resolvedAt,
  items: a.items.map((i) => ({ orderItemId: i.orderItemId, title: i.title, image: i.image, quantity: i.quantity, unitPrice: i.unitPrice, sellerId: i.sellerId })),
});

export interface Reviewer { userId: number; isAdmin: boolean; sellerId: number | null }

/** Return & refund workflow: request (within the return window) → approve/reject → refund + restock. */
export class ReturnService {
  constructor(
    private readonly returns: ReturnRepository,
    private readonly orders: OrderRepository,
    private readonly payments: PaymentService,
    private readonly inventory: InventoryService,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly windowDays: number,
    private readonly notifier: Notifier,
  ) {}

  async request(userId: number, orderId: number, input: { items: { orderItemId: number; quantity: number }[]; reason: string; details?: string | null; refundDestination: RefundDestination }): Promise<ReturnDTO> {
    const id = await this.uow.run(async () => {
      await this.orders.lockOrder(orderId);
      const agg = await this.orders.aggregate(orderId);
      if (!agg) throw new NotFoundError('Order');
      if (agg.order.userId !== userId) throw new ForbiddenError();
      if (agg.order.status !== 'DELIVERED' || !agg.order.deliveredAt) throw new BusinessRuleError('Returns open once your order is delivered', 'NOT_DELIVERED');
      if (addDays(new Date(agg.order.deliveredAt), this.windowDays) < this.clock.now()) throw new BusinessRuleError(`The ${this.windowDays}-day return window has closed`, 'WINDOW_CLOSED');
      const requested = await this.returns.requestedQuantities(agg.items.map((i) => i.id));
      let amount = 0;
      const ratio = agg.order.itemsSubtotal > 0 ? 1 - agg.order.couponDiscount / agg.order.itemsSubtotal : 1;
      // The same item may be listed more than once, so add its lines together before checking the limit.
      const wanted = new Map<number, number>();
      for (const l of input.items) wanted.set(l.orderItemId, (wanted.get(l.orderItemId) ?? 0) + l.quantity);
      const lines = [...wanted].map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
      for (const line of lines) {
        const item = agg.items.find((i) => i.id === line.orderItemId);
        if (!item) throw new BusinessRuleError('Item is not part of this order');
        const left = item.quantity - (requested.get(item.id) ?? 0);
        if (line.quantity > left) throw new BusinessRuleError(`You can return at most ${Math.max(0, left)} of "${item.title}"`, 'QUANTITY');
        amount += Math.round(item.unitPrice * line.quantity * ratio);
      }
      amount = Math.min(amount, agg.order.total - agg.order.refundedAmount);
      const destination: RefundDestination = agg.order.paymentMethod === 'CARD' ? input.refundDestination : 'CREDIT_BALANCE';
      for (const sellerId of new Set(lines.map((l) => agg.items.find((i) => i.id === l.orderItemId)!.sellerId))) {
        await this.notifier.notifySeller(sellerId, { type: 'SELLER', title: 'Return requested', body: `Order ${agg.order.orderNumber}: ${input.reason}.`, link: '/seller/returns' });
      }
      return await this.returns.create({ orderId, userId, status: 'REQUESTED', reason: input.reason, details: input.details ?? null, refundDestination: destination, refundAmount: amount }, lines);
    });
    return toReturnDTO((await this.returns.aggregates([id]))[0]);
  }

  async list(filter: { userId?: number; status?: ReturnStatus; sellerId?: number }, page: PageRequest): Promise<Paginated<ReturnDTO>> {
    const { ids, total } = await this.returns.list(filter, page);
    return paginate((await this.returns.aggregates(ids)).map(toReturnDTO), total, page);
  }

  async detail(id: number, reviewer: Reviewer): Promise<ReturnDTO> {
    const agg = (await this.returns.aggregates([id]))[0];
    if (!agg) throw new NotFoundError('Return');
    this.assertCanView(agg, reviewer);
    return toReturnDTO(agg);
  }

  /** Approving refunds immediately (to card or store credit) and restocks the items. */
  async decide(id: number, reviewer: Reviewer, decision: { approve: boolean; note?: string }): Promise<ReturnDTO> {
    await this.uow.run(async () => {
      const found = (await this.returns.aggregates([id]))[0];
      if (!found) throw new NotFoundError('Return');
      await this.orders.lockOrder(found.ret.orderId);
      const agg = (await this.returns.aggregates([id]))[0]; // read again now that competing decisions must wait
      const ownsAll = reviewer.sellerId !== null && agg.items.every((i) => i.sellerId === reviewer.sellerId);
      if (!reviewer.isAdmin && !ownsAll) throw new ForbiddenError();
      if (agg.ret.status !== 'REQUESTED') throw new BusinessRuleError('This return has already been processed');
      const now = this.clock.now().toISOString();
      if (!decision.approve) {
        await this.returns.update(id, { status: 'REJECTED', decisionNote: decision.note ?? 'Request declined', resolvedAt: now });
        await this.notifier.notify(agg.ret.userId, { type: 'REFUND', title: 'Return declined', body: `Order ${agg.orderNumber}: ${(decision.note ?? 'Request declined').slice(0, 300)}`, link: '/account/returns' });
        return;
      }
      await this.payments.refund(agg.ret.orderId, agg.ret.refundAmount, agg.ret.refundDestination, `Return #${id}`);
      for (const i of agg.items) {
        const item = (await this.orders.findItem(i.orderItemId))!;
        await this.orders.updateItem(item.id, { returnedQuantity: item.returnedQuantity + i.quantity });
      }
      await this.inventory.release(agg.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })), 'RETURN_RESTOCK', id);
      const order = (await this.orders.findById(agg.ret.orderId))!;
      if (order.refundedAmount >= order.total) await this.orders.update(order.id, { status: 'REFUNDED' });
      await this.returns.update(id, { status: 'REFUNDED', decisionNote: decision.note ?? 'Approved and refunded', resolvedAt: now });
      await this.notifier.notify(agg.ret.userId, { type: 'REFUND', title: 'Refund issued', body: `${formatMoney(agg.ret.refundAmount)} was refunded for order ${agg.orderNumber}.`, link: '/account/returns' });
    });
    return toReturnDTO((await this.returns.aggregates([id]))[0]);
  }

  private assertCanView(agg: ReturnAggregate, r: Reviewer) {
    if (r.isAdmin || agg.ret.userId === r.userId) return;
    if (r.sellerId !== null && agg.items.some((i) => i.sellerId === r.sellerId)) return;
    throw new ForbiddenError();
  }
}
