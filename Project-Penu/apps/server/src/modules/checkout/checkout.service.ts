import type { PaymentInput, PriceBreakdownDTO, ShippingMethod } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { BusinessRuleError, NotFoundError } from '../../core/errors';
import type { UnitOfWork } from '../../db/transaction';
import type { AddressRepository } from '../account/address.repository';
import type { CartRepository } from '../cart/cart.repository';
import type { CartLineResolver, ResolvedLine } from '../cart/cartLineResolver';
import type { CouponRepository } from '../promotions/coupon.repository';
import type { InventoryService } from '../orders/inventory.service';
import type { OrderRepository } from '../orders/order.repository';
import type { PaymentOutcome, PaymentService } from '../orders/payment.service';
import type { PricingService } from './pricing.service';
import type { CreditWallet } from '../../infrastructure/payments/creditBalanceGateway';

export interface PlaceOrderInput { addressId: number; shippingMethod: ShippingMethod; couponCode?: string | null; payment: PaymentInput }

const orderNumber = (now: Date) =>
  `PO-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(Math.random() * 1e8).toString().padStart(8, '0')}`;

/**
 * Checkout orchestration. Order creation (validation, pricing, stock reservation, coupon
 * redemption, cart clean-up) is one atomic transaction; payment runs next so a declined
 * card leaves an unpaid order the shopper can retry, like a real marketplace.
 */
export class CheckoutService {
  constructor(
    private readonly cart: CartRepository,
    private readonly lines: CartLineResolver,
    private readonly pricing: PricingService,
    private readonly addresses: AddressRepository,
    private readonly orders: OrderRepository,
    private readonly coupons: CouponRepository,
    private readonly inventory: InventoryService,
    private readonly payments: PaymentService,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly shoppers: Pick<CreditWallet, 'lockUser'>,
  ) {}

  private async selectedLines(userId: number): Promise<ResolvedLine[]> {
    const rows = (await this.cart.list(userId)).filter((r) => r.selected);
    return await this.lines.resolve(rows.map((r) => ({ variantId: r.variantId, quantity: r.quantity })));
  }

  async quote(userId: number, shippingMethod: ShippingMethod, couponCode?: string | null): Promise<PriceBreakdownDTO> {
    const lines = (await this.selectedLines(userId)).filter((l) => l.available);
    return (await this.pricing.quote(userId, lines, shippingMethod, couponCode)).breakdown;
  }

  async placeOrder(userId: number, input: PlaceOrderInput): Promise<{ orderId: number; orderNumber: string; payment: PaymentOutcome }> {
    const created = await this.uow.run(async () => {
      await this.shoppers.lockUser(userId); // one checkout at a time per shopper
      const lines = await this.selectedLines(userId);
      if (!lines.length) throw new BusinessRuleError('Your cart has no selected items', 'EMPTY_CART');
      const unavailable = lines.filter((l) => !l.available);
      if (unavailable.length) {
        throw new BusinessRuleError(`${unavailable[0].product.title} is no longer available in that quantity`, 'ITEM_UNAVAILABLE',
          { variantIds: unavailable.map((l) => l.variant.id) });
      }
      const address = await this.addresses.findForUser(userId, input.addressId);
      if (!address) throw new NotFoundError('Address');
      if (input.couponCode) await this.coupons.lockByCode(input.couponCode); // so a limited coupon cannot be used past its limit
      const quote = await this.pricing.quote(userId, lines, input.shippingMethod, input.couponCode);
      if (input.couponCode && quote.couponError) throw new BusinessRuleError(quote.couponError, 'COUPON_INVALID');
      const b = quote.breakdown;
      const now = this.clock.now();
      const order = await this.orders.create({
        orderNumber: orderNumber(now), userId, status: 'PENDING_PAYMENT', paymentStatus: 'UNPAID', paymentMethod: input.payment.method,
        shippingMethod: input.shippingMethod,
        shippingAddress: { fullName: address.fullName, phone: address.phone, line1: address.line1, line2: address.line2 ?? null, city: address.city, state: address.state, postalCode: address.postalCode, country: address.country },
        itemsSubtotal: b.itemsSubtotal, productSavings: b.productSavings, couponId: quote.coupon?.id ?? null, couponCode: quote.coupon?.code ?? null,
        couponDiscount: b.couponDiscount, shippingFee: b.shippingFee - b.shippingDiscount, tax: b.tax, total: b.total,
      }, lines.map((l) => ({
        productId: l.product.id, variantId: l.variant.id, sellerId: l.product.sellerId, title: l.product.title, image: l.product.images[0] ?? '',
        variantLabel: l.label, unitPrice: l.unitPrice, compareAtPrice: l.compareAtPrice, quantity: l.quantity, flashDealId: l.deal?.id ?? null,
      })));
      await this.inventory.reserve(lines.map((l) => ({ variantId: l.variant.id, quantity: l.quantity, flashDealId: l.deal?.id ?? null, title: l.product.title })), order.id);
      if (quote.coupon) await this.coupons.incrementUsed(quote.coupon.id, 1);
      await this.cart.removeVariants(userId, lines.map((l) => l.variant.id));
      return order;
    });
    const payment = await this.payments.pay(created.id, userId, input.payment);
    return { orderId: created.id, orderNumber: created.orderNumber, payment };
  }
}
