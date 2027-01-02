import type { PaymentInput, RefundDestination } from '@temo/shared';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../core/errors';
import type { UnitOfWork } from '../../db/transaction';
import type { PaymentGatewayRegistry } from '../../infrastructure/payments/paymentGateway';
import type { FulfillmentService } from '../shipping/fulfillment.service';
import type { OrderRepository } from './order.repository';

export interface PaymentOutcome { status: 'SUCCEEDED' | 'FAILED' | 'PENDING'; message: string }

/** Charges and refunds through the gateway registry and keeps the order's payment state consistent. */
export class PaymentService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly gateways: PaymentGatewayRegistry,
    private readonly fulfillment: FulfillmentService,
    private readonly uow: UnitOfWork,
  ) {}

  async pay(orderId: number, userId: number, payment: PaymentInput): Promise<PaymentOutcome> {
    return await this.uow.run(async () => {
      await this.orders.lockOrder(orderId);
      const order = await this.orders.findById(orderId);
      if (!order) throw new NotFoundError('Order');
      if (order.userId !== userId) throw new ForbiddenError();
      if (order.status !== 'PENDING_PAYMENT') throw new BusinessRuleError('This order does not need payment', 'ALREADY_PAID');
      const gateway = this.gateways.get(payment.method);
      const result = await gateway.charge({ orderId, userId, amount: order.total, payment });
      await this.orders.addPayment({
        orderId, kind: 'CHARGE', method: payment.method, provider: gateway.provider, status: result.status, amount: order.total,
        reference: result.reference, cardLast4: result.cardLast4 ?? null, cardBrand: result.cardBrand ?? null, message: result.message,
      });
      await this.orders.update(orderId, { paymentMethod: payment.method });
      if (result.status === 'FAILED') {
        await this.orders.setPaymentStatus(orderId, 'FAILED');
      } else {
        await this.fulfillment.onOrderPaid(orderId, result.status === 'PENDING' ? 'COD_PENDING' : 'PAID');
      }
      return { status: result.status, message: result.message };
    });
  }

  /**
   * Refunds part or all of an order. Store credit is used when requested or when the original
   * payment cannot be reversed (cash on delivery). Must be called inside a transaction.
   */
  async refund(orderId: number, amount: number, destination: RefundDestination, note: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new NotFoundError('Order');
    if (amount <= 0) return;
    const remaining = order.total - order.refundedAmount;
    if (amount > remaining) throw new BusinessRuleError('Refund exceeds the amount paid');
    const agg = (await this.orders.aggregate(orderId))!;
    const charge = agg.payments.find((p) => p.kind === 'CHARGE' && p.status === 'SUCCEEDED');
    if (!charge) throw new BusinessRuleError('This order has no captured payment to refund');
    const useCredit = destination === 'CREDIT_BALANCE' || charge.method !== 'CARD';
    const gateway = this.gateways.get(useCredit ? 'CREDIT_BALANCE' : charge.method);
    const result = await gateway.refund({ orderId, userId: order.userId, amount, originalReference: charge.reference });
    await this.orders.addPayment({
      orderId, kind: 'REFUND', method: useCredit ? 'CREDIT_BALANCE' : charge.method, provider: gateway.provider, status: result.status,
      amount, reference: result.reference, message: `${note} — ${result.message}`, cardLast4: useCredit ? null : charge.cardLast4, cardBrand: useCredit ? null : charge.cardBrand,
    });
    if (result.status !== 'SUCCEEDED') throw new BusinessRuleError('The refund could not be processed');
    const refunded = order.refundedAmount + amount;
    await this.orders.update(orderId, { refundedAmount: refunded, paymentStatus: refunded >= order.total ? 'REFUNDED' : 'PARTIALLY_REFUNDED' });
  }
}
