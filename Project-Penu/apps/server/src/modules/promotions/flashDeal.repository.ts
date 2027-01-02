import { and, desc, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { flashDeals, productVariants } from '../../db/schema';
import { insertReturning } from '../../db/sql';

export type FlashDealRow = typeof flashDeals.$inferSelect & { productId: number };

export interface FlashDealRepository {
  activeForVariants(variantIds: number[], nowIso: string): Promise<FlashDealRow[]>;
  listActive(nowIso: string, limit: number): Promise<FlashDealRow[]>;
  listAll(): Promise<FlashDealRow[]>;
  findById(id: number): Promise<FlashDealRow | undefined>;
  create(data: { variantId: number; dealPrice: number; startsAt: string; endsAt: string; quantityLimit: number }): Promise<number>;
  update(id: number, data: { variantId: number; dealPrice: number; startsAt: string; endsAt: string; quantityLimit: number }): Promise<void>;
  delete(id: number): Promise<void>;
  /** Returns false, changing nothing, if a sale would pass the deal's quantity limit. */
  incrementSold(id: number, qty: number): Promise<boolean>;
}


export class DrizzleFlashDealRepository implements FlashDealRepository {
  constructor(private readonly db: DB) {}
  private base() {
    return this.db.select({
      id: flashDeals.id, variantId: flashDeals.variantId, dealPrice: flashDeals.dealPrice, startsAt: flashDeals.startsAt,
      endsAt: flashDeals.endsAt, quantityLimit: flashDeals.quantityLimit, soldCount: flashDeals.soldCount,
      createdAt: flashDeals.createdAt, productId: productVariants.productId,
    }).from(flashDeals).innerJoin(productVariants, eq(productVariants.id, flashDeals.variantId));
  }
  private activeCond(nowIso: string) {
    return and(lte(flashDeals.startsAt, nowIso), gt(flashDeals.endsAt, nowIso), sql`${flashDeals.soldCount} < ${flashDeals.quantityLimit}`);
  }
  async activeForVariants(variantIds: number[], nowIso: string) {
    if (!variantIds.length) return [];
    return await this.base().where(and(inArray(flashDeals.variantId, variantIds), this.activeCond(nowIso)));
  }
  async listActive(nowIso: string, limit: number) {
    return await this.base().where(this.activeCond(nowIso)).orderBy(flashDeals.endsAt).limit(limit);
  }
  async listAll() { return await this.base().orderBy(desc(flashDeals.id)); }
  async findById(id: number) { return (await this.base().where(eq(flashDeals.id, id)))[0]; }
  async create(data: { variantId: number; dealPrice: number; startsAt: string; endsAt: string; quantityLimit: number }) {
    return (await insertReturning(this.db, flashDeals, data)).id;
  }
  async update(id: number, data: { variantId: number; dealPrice: number; startsAt: string; endsAt: string; quantityLimit: number }) {
    await this.db.update(flashDeals).set(data).where(eq(flashDeals.id, id));
  }
  async delete(id: number) { await this.db.delete(flashDeals).where(eq(flashDeals.id, id)); }
  async incrementSold(id: number, qty: number) {
    const fits = qty > 0 ? sql`${flashDeals.soldCount} + ${qty} <= ${flashDeals.quantityLimit}` : undefined;
    const [result] = await this.db.update(flashDeals).set({ soldCount: sql`${flashDeals.soldCount} + ${qty}` }).where(and(eq(flashDeals.id, id), fits));
    return result.affectedRows > 0;
  }
}
