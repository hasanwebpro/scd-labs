import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { reviews, users } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';
import { insertReturning } from '../../db/sql';

export type ReviewRow = typeof reviews.$inferSelect & { userName: string };

export interface ReviewRepository {
  listForProduct(productId: number, filter: { rating?: number; sort: 'recent' | 'helpful' }, page: PageRequest): Promise<{ items: ReviewRow[]; total: number }>;
  create(data: { productId: number; userId: number; orderItemId: number; rating: number; body: string; variantLabel: string }): Promise<number>;
  reviewedOrderItemIds(orderItemIds: number[]): Promise<Set<number>>;
  markHelpful(id: number): Promise<boolean>;
}

export class DrizzleReviewRepository implements ReviewRepository {
  constructor(private readonly db: DB) {}
  async listForProduct(productId: number, filter: { rating?: number; sort: 'recent' | 'helpful' }, page: PageRequest) {
    const where = and(eq(reviews.productId, productId), filter.rating ? eq(reviews.rating, filter.rating) : undefined);
    const items = (await this.db.select({ r: reviews, userName: users.name }).from(reviews).innerJoin(users, eq(users.id, reviews.userId)).where(where)
      .orderBy(filter.sort === 'helpful' ? desc(reviews.helpfulCount) : desc(reviews.createdAt), desc(reviews.id))
      .limit(page.pageSize).offset(offsetOf(page))).map((x) => ({ ...x.r, userName: x.userName }));
    const total = (await this.db.select({ c: count() }).from(reviews).where(where))[0]?.c ?? 0;
    return { items, total };
  }
  async create(data: { productId: number; userId: number; orderItemId: number; rating: number; body: string; variantLabel: string }) {
    return (await insertReturning(this.db, reviews, data)).id;
  }
  async reviewedOrderItemIds(orderItemIds: number[]) {
    if (!orderItemIds.length) return new Set<number>();
    return new Set((await this.db.select({ id: reviews.orderItemId }).from(reviews).where(inArray(reviews.orderItemId, orderItemIds))).map((r) => r.id!));
  }
  async markHelpful(id: number) {
    return (await this.db.update(reviews).set({ helpfulCount: sql`${reviews.helpfulCount} + 1` }).where(eq(reviews.id, id)))[0].affectedRows > 0;
  }
}
