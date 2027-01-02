import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { cartItems } from '../../db/schema';

export type CartItemRow = typeof cartItems.$inferSelect;

export interface CartRepository {
  list(userId: number): Promise<CartItemRow[]>;
  find(userId: number, itemId: number): Promise<CartItemRow | undefined>;
  findByVariant(userId: number, variantId: number): Promise<CartItemRow | undefined>;
  add(userId: number, variantId: number, quantity: number, cap: number): Promise<void>;
  update(userId: number, itemId: number, data: { quantity?: number; selected?: boolean }): Promise<void>;
  setAllSelected(userId: number, selected: boolean): Promise<void>;
  remove(userId: number, itemIds: number[]): Promise<void>;
  removeVariants(userId: number, variantIds: number[]): Promise<void>;
  count(userId: number): Promise<number>;
}

export class DrizzleCartRepository implements CartRepository {
  constructor(private readonly db: DB) {}
  async list(userId: number) { return await this.db.select().from(cartItems).where(eq(cartItems.userId, userId)).orderBy(asc(cartItems.id)); }
  async find(userId: number, itemId: number) { return (await this.db.select().from(cartItems).where(and(eq(cartItems.userId, userId), eq(cartItems.id, itemId))))[0]; }
  async findByVariant(userId: number, variantId: number) {
    return (await this.db.select().from(cartItems).where(and(eq(cartItems.userId, userId), eq(cartItems.variantId, variantId))))[0];
  }
  /** Upsert: adding an existing variant increases its quantity, capped at `cap`. */
  async add(userId: number, variantId: number, quantity: number, cap: number) {
    await this.db.insert(cartItems).values({ userId, variantId, quantity: Math.min(quantity, cap) })
      .onDuplicateKeyUpdate({ set: { quantity: sql`LEAST(${cap}, ${cartItems.quantity} + ${quantity})`, selected: true } });
  }
  async update(userId: number, itemId: number, data: { quantity?: number; selected?: boolean }) {
    await this.db.update(cartItems).set(data).where(and(eq(cartItems.userId, userId), eq(cartItems.id, itemId)));
  }
  async setAllSelected(userId: number, selected: boolean) { await this.db.update(cartItems).set({ selected }).where(eq(cartItems.userId, userId)); }
  async remove(userId: number, itemIds: number[]) {
    if (itemIds.length) await this.db.delete(cartItems).where(and(eq(cartItems.userId, userId), inArray(cartItems.id, itemIds)));
  }
  async removeVariants(userId: number, variantIds: number[]) {
    if (variantIds.length) await this.db.delete(cartItems).where(and(eq(cartItems.userId, userId), inArray(cartItems.variantId, variantIds)));
  }
  async count(userId: number) { return (await this.db.select({ c: sql<number>`coalesce(sum(${cartItems.quantity}),0)` }).from(cartItems).where(eq(cartItems.userId, userId)))[0]?.c ?? 0; }
}
