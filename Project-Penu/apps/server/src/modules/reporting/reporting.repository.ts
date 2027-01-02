import { sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { queryRows } from '../../db/sql';

const REVENUE_ORDERS = sql`o.status NOT IN ('CANCELLED', 'PENDING_PAYMENT')`;

export interface SalesPoint { date: string; revenue: number; orders: number }
export interface TopProduct { productId: number; title: string; units: number; revenue: number }

/** Read-only analytics queries (CQRS-style read model) for the seller and admin dashboards. */
export interface ReportingRepository {
  totals(sellerId?: number): Promise<{ revenue: number; orders: number; units: number }>;
  salesByDay(days: number, sellerId?: number): Promise<SalesPoint[]>;
  topProducts(limit: number, sellerId?: number): Promise<TopProduct[]>;
}

export class SqlReportingRepository implements ReportingRepository {
  constructor(private readonly db: DB) {}
  private scope(sellerId?: number) { return sellerId ? sql`AND oi.seller_id = ${sellerId}` : sql``; }
  async totals(sellerId?: number) {
    const r = (await queryRows<{ revenue: number; orders: number; units: number }>(this.db, sql`
      SELECT COALESCE(SUM(oi.unit_price * (oi.quantity - oi.returned_quantity)),0) AS revenue, COUNT(DISTINCT o.id) AS orders,
             COALESCE(SUM(oi.quantity - oi.returned_quantity),0) AS units
      FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE ${REVENUE_ORDERS} ${this.scope(sellerId)}`))[0];
    return r ?? { revenue: 0, orders: 0, units: 0 };
  }
  async salesByDay(days: number, sellerId?: number) {
    const rows = await queryRows<SalesPoint>(this.db, sql`
      SELECT DATE_FORMAT(o.created_at, '%Y-%m-%d') AS date, SUM(oi.unit_price * oi.quantity) AS revenue, COUNT(DISTINCT o.id) AS orders
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE ${REVENUE_ORDERS} AND o.created_at >= UTC_DATE() - INTERVAL ${sql.raw(String(Math.trunc(days) - 1))} DAY ${this.scope(sellerId)}
      GROUP BY DATE_FORMAT(o.created_at, '%Y-%m-%d') ORDER BY date`);
    const out: SalesPoint[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      out.push(rows.find((r) => r.date === d) ?? { date: d, revenue: 0, orders: 0 });
    }
    return out;
  }
  async topProducts(limit: number, sellerId?: number) {
    return await queryRows<TopProduct>(this.db, sql`
      SELECT oi.product_id AS productId, MAX(oi.title) AS title, SUM(oi.quantity) AS units, SUM(oi.unit_price * oi.quantity) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE ${REVENUE_ORDERS} ${this.scope(sellerId)}
      GROUP BY oi.product_id ORDER BY units DESC LIMIT ${sql.raw(String(Math.trunc(limit)))}`);
  }
}
