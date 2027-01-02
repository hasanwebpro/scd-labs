import { and, desc, eq, sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { wishlistItems } from '../../db/schema';

export interface WishlistRepository {
  productIds(userId: number): Promise<number[]>;
  has(userId: number, productId: number): Promise<boolean>;
  add(userId: number, productId: number): Promise<void>;
  remove(userId: number, productId: number): Promise<void>;
}

export class DrizzleWishlistRepository implements WishlistRepository {
  constructor(private readonly db: DB) {}
  async productIds(userId: number) {
    return (await this.db.select({ id: wishlistItems.productId }).from(wishlistItems).where(eq(wishlistItems.userId, userId))
      .orderBy(desc(wishlistItems.createdAt))).map((r) => r.id);
  }
  async has(userId: number, productId: number) {
    return !!(await this.db.select().from(wishlistItems).where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId))))[0];
  }
  async add(userId: number, productId: number) { await this.db.insert(wishlistItems).values({ userId, productId }).onDuplicateKeyUpdate({ set: { userId: sql`user_id` } }); }
  async remove(userId: number, productId: number) {
    await this.db.delete(wishlistItems).where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId)));
  }
}
