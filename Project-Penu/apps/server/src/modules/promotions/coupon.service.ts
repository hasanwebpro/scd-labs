import { formatMoney, type CouponDTO } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { BusinessRuleError, NotFoundError } from '../../core/errors';
import type { UserRegisteredListener } from '../auth/auth.service';
import type { CouponRepository, CouponRow, CouponWrite } from './coupon.repository';
import type { CouponRuleRegistry, DiscountResult } from './couponRules';
import { inSequence } from '../../db/sql';

/** Port answering "has this shopper placed a paid order before?" (implemented by orders). */
export interface PurchaseHistory { hasPaidOrders(userId: number): Promise<boolean> }

export const toCouponDTO = (c: CouponRow, extra: Partial<CouponDTO> = {}): CouponDTO => ({
  id: c.id, code: c.code, description: c.description, type: c.type, value: c.value, minSpend: c.minSpend, maxDiscount: c.maxDiscount,
  startsAt: c.startsAt, endsAt: c.endsAt, usageLimit: c.usageLimit, usedCount: c.usedCount, perUserLimit: c.perUserLimit,
  newUsersOnly: c.newUsersOnly, isActive: c.isActive, isPublic: c.isPublic, ...extra,
});

export class CouponService implements UserRegisteredListener {
  constructor(
    private readonly coupons: CouponRepository,
    private readonly rules: CouponRuleRegistry,
    private readonly history: PurchaseHistory,
    private readonly clock: Clock,
  ) {}

  /** New shoppers automatically receive the welcome coupon bundle. */
  async onUserRegistered(userId: number): Promise<void> {
    for (const c of (await this.coupons.newUserCoupons())) await this.coupons.claim(userId, c.id);
  }

  async available(userId: number | null): Promise<CouponDTO[]> {
    const claimed = new Set(userId ? await this.coupons.claimedIds(userId) : []);
    return (await this.coupons.listPublicActive(this.clock.now().toISOString())).map((c) => toCouponDTO(c, { claimed: claimed.has(c.id) }));
  }

  async wallet(userId: number): Promise<CouponDTO[]> {
    return await inSequence((await this.coupons.claimed(userId)), async (c) => toCouponDTO(c, { claimed: true, usable: await this.eligibilityError(c, userId, Number.MAX_SAFE_INTEGER) === null }));
  }

  async claim(userId: number, code: string): Promise<CouponDTO> {
    const c = await this.coupons.findByCode(code);
    if (!c || !c.isActive) throw new NotFoundError('Coupon');
    const err = await this.eligibilityError(c, userId, Number.MAX_SAFE_INTEGER);
    if (err) throw new BusinessRuleError(err, 'COUPON_INELIGIBLE');
    await this.coupons.claim(userId, c.id);
    return toCouponDTO(c, { claimed: true, usable: true });
  }

  /** Validates a code for an order and computes the discount. Returns a reason when not applicable. */
  async evaluate(code: string, userId: number, ctx: { merchandise: number; shippingFee: number }):
    Promise<{ coupon: CouponRow; result: DiscountResult } | { error: string }> {
    const c = await this.coupons.findByCode(code);
    if (!c) return { error: 'This coupon code does not exist' };
    const err = await this.eligibilityError(c, userId, ctx.merchandise);
    if (err) return { error: err };
    const result = this.rules.apply(c, ctx);
    if (result.itemDiscount === 0 && result.shippingDiscount === 0) return { error: 'This coupon gives no extra discount on your current order' };
    return { coupon: c, result };
  }

  private async eligibilityError(c: CouponRow, userId: number, merchandise: number): Promise<string | null> {
    const now = this.clock.now().toISOString();
    if (!c.isActive) return 'This coupon is no longer active';
    if (c.startsAt && c.startsAt > now) return 'This coupon is not active yet';
    if (c.endsAt && c.endsAt <= now) return 'This coupon has expired';
    if (c.usageLimit !== null && c.usedCount >= c.usageLimit) return 'This coupon has been fully redeemed';
    if (await this.coupons.userRedemptions(userId, c.id) >= c.perUserLimit) return 'You have already used this coupon';
    if (c.newUsersOnly && await this.history.hasPaidOrders(userId)) return 'This coupon is for first orders only';
    if (merchandise < c.minSpend) return `Spend ${formatMoney(c.minSpend - merchandise)} more to use this coupon`;
    return null;
  }

  // ---- back-office ----
  async listAll(): Promise<CouponDTO[]> { return (await this.coupons.listAll()).map((c) => toCouponDTO(c)); }
  async create(data: CouponWrite): Promise<CouponDTO> {
    if (await this.coupons.findByCode(data.code)) throw new BusinessRuleError('A coupon with this code already exists', 'DUPLICATE');
    return toCouponDTO(await this.coupons.create(data));
  }
  async update(id: number, data: CouponWrite): Promise<CouponDTO> {
    const existing = await this.coupons.findById(id);
    if (!existing) throw new NotFoundError('Coupon');
    const clash = await this.coupons.findByCode(data.code);
    if (clash && clash.id !== id) throw new BusinessRuleError('A coupon with this code already exists', 'DUPLICATE');
    await this.coupons.update(id, data);
    return toCouponDTO((await this.coupons.findById(id))!);
  }
  async remove(id: number): Promise<void> {
    const c = await this.coupons.findById(id);
    if (!c) throw new NotFoundError('Coupon');
    if (c.usedCount > 0) { await this.coupons.update(id, { isActive: false }); return; } // keep history for redeemed coupons
    await this.coupons.delete(id);
  }
}
