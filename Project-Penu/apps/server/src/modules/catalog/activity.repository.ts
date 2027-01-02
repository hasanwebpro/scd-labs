import { desc, eq, sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { productViews, searchLogs } from '../../db/schema';
import { queryRows } from '../../db/sql';

/** Behavioural signals used for personalisation and search suggestions. */
export interface ActivityRepository {
  recordView(userId: number, productId: number): Promise<void>;
  recentViewedProductIds(userId: number, limit: number): Promise<number[]>;
  clearViews(userId: number): Promise<void>;
  logSearch(term: string, userId: number | null, resultCount: number): Promise<void>;
  popularSearches(prefix: string, limit: number): Promise<string[]>;
  categoryAffinity(userId: number): Promise<{ categoryId: number; weight: number }[]>;
}

export class DrizzleActivityRepository implements ActivityRepository {
  constructor(private readonly db: DB) {}
  async recordView(userId: number, productId: number) { await this.db.insert(productViews).values({ userId, productId }); }
  async recentViewedProductIds(userId: number, limit: number) {
    return (await queryRows<{ id: number }>(this.db, sql`SELECT product_id AS id FROM product_views WHERE user_id = ${userId}
      GROUP BY product_id ORDER BY MAX(viewed_at) DESC LIMIT ${sql.raw(String(Math.trunc(limit)))}`)).map((r) => r.id);
  }
  async clearViews(userId: number) { await this.db.delete(productViews).where(eq(productViews.userId, userId)); }
  async logSearch(term: string, userId: number | null, resultCount: number) {
    await this.db.insert(searchLogs).values({ term: term.toLowerCase().trim().slice(0, 100), userId, resultCount });
  }
  async popularSearches(prefix: string, limit: number) {
    return (await this.db.select({ term: searchLogs.term }).from(searchLogs)
      .where(sql`${searchLogs.term} LIKE ${prefix.toLowerCase() + '%'} AND ${searchLogs.resultCount} > 0`)
      .groupBy(searchLogs.term).orderBy(desc(sql`count(*)`)).limit(limit)).map((r) => r.term);
  }
  /** Weighted interest per category: views (1), wishlist (3), cart (4), purchases (5). */
  async categoryAffinity(userId: number) {
    return await queryRows<{ categoryId: number; weight: number }>(this.db, sql`
      SELECT category_id AS categoryId, SUM(w) AS weight FROM (
        SELECT p.category_id, 1 AS w FROM (SELECT product_id FROM product_views WHERE user_id = ${userId} ORDER BY viewed_at DESC LIMIT 60) pv JOIN products p ON p.id = pv.product_id
        UNION ALL SELECT p.category_id, 3 FROM wishlist_items w JOIN products p ON p.id = w.product_id WHERE w.user_id = ${userId}
        UNION ALL SELECT p.category_id, 4 FROM cart_items c JOIN product_variants v ON v.id = c.variant_id JOIN products p ON p.id = v.product_id WHERE c.user_id = ${userId}
        UNION ALL SELECT oi_p.category_id, 5 FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN products oi_p ON oi_p.id = oi.product_id WHERE o.user_id = ${userId}
      ) AS weighted GROUP BY category_id ORDER BY weight DESC LIMIT 8`);
  }
}
