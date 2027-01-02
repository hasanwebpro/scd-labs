import type { PriceBreakdownDTO, ShippingMethod } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { etaRange, type ShippingRatePolicy } from '../../infrastructure/shipping/shippingRates';
import type { CouponRow } from '../promotions/coupon.repository';
import type { CouponService } from '../promotions/coupon.service';

export interface PricedLine { unitPrice: number; compareAtPrice: number | null; quantity: number }
export interface QuoteResult { breakdown: PriceBreakdownDTO; coupon: CouponRow | null; couponError: string | null }

/**
 * Pure order-total calculator (prices in cents): items → product savings → coupon →
 * shipping → tax. Used identically by the cart, checkout preview and order placement,
 * so the amount charged always equals the amount shown.
 */
export class PricingService {
  constructor(
    private readonly shipping: ShippingRatePolicy,
    private readonly coupons: CouponService,
    private readonly clock: Clock,
    private readonly taxRateBps: number,
  ) {}

  async quote(userId: number | null, lines: PricedLine[], method: ShippingMethod, couponCode?: string | null): Promise<QuoteResult> {
    const itemsSubtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    const itemsOriginal = lines.reduce((s, l) => s + Math.max(l.compareAtPrice ?? 0, l.unitPrice) * l.quantity, 0);
    const ship = this.shipping.quote(method, itemsSubtotal);
    const shippingFee = lines.length ? ship.fee : 0;

    let couponDiscount = 0;
    let shippingDiscount = 0;
    let coupon: CouponRow | null = null;
    let couponError: string | null = null;
    if (couponCode && userId && lines.length) {
      const evaluated = await this.coupons.evaluate(couponCode, userId, { merchandise: itemsSubtotal, shippingFee });
      if ('error' in evaluated) couponError = evaluated.error;
      else {
        coupon = evaluated.coupon;
        couponDiscount = evaluated.result.itemDiscount;
        shippingDiscount = evaluated.result.shippingDiscount;
      }
    } else if (couponCode && !userId) couponError = 'Sign in to use coupons';

    const taxable = Math.max(0, itemsSubtotal - couponDiscount);
    const tax = Math.round((taxable * this.taxRateBps) / 10_000);
    const total = Math.max(0, taxable + shippingFee - shippingDiscount + tax);
    return {
      coupon,
      couponError,
      breakdown: {
        itemsSubtotal, itemsOriginal, productSavings: itemsOriginal - itemsSubtotal, couponDiscount, shippingFee, shippingDiscount, tax, total,
        couponCode: coupon?.code ?? null, couponMessage: couponError ?? (coupon ? coupon.description : null),
        freeShippingThreshold: ship.freeThreshold, amountToFreeShipping: Math.max(0, ship.freeThreshold - itemsSubtotal),
        shippingMethod: method, estimatedDelivery: etaRange(this.clock.now(), ship.etaDays),
      },
    };
  }
}
