import type { CouponType } from '@temo/shared';
import type { CouponRow } from './coupon.repository';

export interface DiscountContext { merchandise: number; shippingFee: number }
export interface DiscountResult { itemDiscount: number; shippingDiscount: number }

/** Strategy per coupon type (Open/Closed: new coupon kinds are new classes). */
export interface CouponRule { readonly type: CouponType; apply(c: CouponRow, ctx: DiscountContext): DiscountResult }

export class PercentOffRule implements CouponRule {
  readonly type = 'PERCENT' as const;
  apply(c: CouponRow, ctx: DiscountContext): DiscountResult {
    const raw = Math.floor((ctx.merchandise * c.value) / 100);
    return { itemDiscount: Math.min(c.maxDiscount ?? raw, raw, ctx.merchandise), shippingDiscount: 0 };
  }
}
export class FixedAmountRule implements CouponRule {
  readonly type = 'FIXED' as const;
  apply(c: CouponRow, ctx: DiscountContext): DiscountResult { return { itemDiscount: Math.min(c.value, ctx.merchandise), shippingDiscount: 0 }; }
}
export class FreeShippingRule implements CouponRule {
  readonly type = 'FREE_SHIPPING' as const;
  apply(_c: CouponRow, ctx: DiscountContext): DiscountResult { return { itemDiscount: 0, shippingDiscount: ctx.shippingFee }; }
}

export class CouponRuleRegistry {
  private readonly rules: Map<CouponType, CouponRule>;
  constructor(rules: CouponRule[]) { this.rules = new Map(rules.map((r) => [r.type, r])); }
  apply(c: CouponRow, ctx: DiscountContext): DiscountResult {
    const rule = this.rules.get(c.type);
    if (!rule) throw new Error(`No rule for coupon type ${c.type}`);
    return rule.apply(c, ctx);
  }
}
