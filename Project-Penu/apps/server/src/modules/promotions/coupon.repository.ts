import { and, desc, eq, inArray, sql, or, isNull, lte, gt } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { coupons, orders, userCoupons } from '../../db/schema';
import { insertReturning } from '../../db/sql';

export type CouponRow = typeof coupons.$inferSelect;
export type CouponWrite = Omit<typeof coupons.$inferInsert, 'id' | 'usedCount' | 'createdAt'>;

export interface CouponRepository {
  findById(id: number): Promise<CouponRow | undefined>;
  /** Holds the row until the transaction ends, so competing requests take turns. */
  lockByCode(code: string): Promise<void>;
  findByCode(code: string): Promise<CouponRow | undefined>;
  listAll(): Promise<CouponRow[]>;
  listPublicActive(nowIso: string): Promise<CouponRow[]>;
  create(data: CouponWrite): Promise<CouponRow>;
  update(id: number, data: Partial<CouponWrite>): Promise<void>;
  delete(id: number): Promise<void>;
  claim(userId: number, couponId: number): Promise<void>;
  claimedIds(userId: number): Promise<number[]>;
  claimed(userId: number): Promise<CouponRow[]>;
  /** Counts redemptions on orders that were not cancelled. */
  userRedemptions(userId: number, couponId: number): Promise<number>;
  incrementUsed(couponId: number, delta: number): Promise<void>;
  newUserCoupons(): Promise<CouponRow[]>;
}

export class DrizzleCouponRepository implements CouponRepository {
  constructor(private readonly db: DB) {}
  async lockByCode(code: string) { await this.db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, code)).for('update'); }
  async findById(id: number) { return (await this.db.select().from(coupons).where(eq(coupons.id, id)))[0]; }
  async findByCode(code: string) { return (await this.db.select().from(coupons).where(eq(coupons.code, code.toUpperCase())))[0]; }
  async listAll() { return await this.db.select().from(coupons).orderBy(desc(coupons.id)); }
  async listPublicActive(nowIso: string) {
    return await this.db.select().from(coupons).where(and(eq(coupons.isActive, true), eq(coupons.isPublic, true),
      or(isNull(coupons.startsAt), lte(coupons.startsAt, nowIso)), or(isNull(coupons.endsAt), gt(coupons.endsAt, nowIso)),
      sql`(${coupons.usageLimit} IS NULL OR ${coupons.usedCount} < ${coupons.usageLimit})`)).orderBy(desc(coupons.value));
  }
  async create(data: CouponWrite) { return await insertReturning(this.db, coupons, data); }
  async update(id: number, data: Partial<CouponWrite>) { await this.db.update(coupons).set(data).where(eq(coupons.id, id)); }
  async delete(id: number) { await this.db.delete(coupons).where(eq(coupons.id, id)); }
  async claim(userId: number, couponId: number) { await this.db.insert(userCoupons).values({ userId, couponId }).onDuplicateKeyUpdate({ set: { userId: sql`user_id` } }); }
  async claimedIds(userId: number) { return (await this.db.select({ id: userCoupons.couponId }).from(userCoupons).where(eq(userCoupons.userId, userId))).map((r) => r.id); }
  async claimed(userId: number) {
    const ids = await this.claimedIds(userId);
    return ids.length ? await this.db.select().from(coupons).where(inArray(coupons.id, ids)) : [];
  }
  async userRedemptions(userId: number, couponId: number) {
    return (await this.db.select({ c: sql<number>`count(*)` }).from(orders)
      .where(and(eq(orders.userId, userId), eq(orders.couponId, couponId), sql`${orders.status} <> 'CANCELLED'`)))[0]?.c ?? 0;
  }
  async incrementUsed(couponId: number, delta: number) {
    await this.db.update(coupons).set({ usedCount: sql`GREATEST(0, ${coupons.usedCount} + ${delta})` }).where(eq(coupons.id, couponId));
  }
  async newUserCoupons() { return await this.db.select().from(coupons).where(and(eq(coupons.newUsersOnly, true), eq(coupons.isActive, true))); }
}
