import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import type { ReturnStatus } from '@temo/shared';
import type { DB } from '../../db/client';
import { orderItems, orders, returnItems, returnRequests, users } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';
import { insertReturning } from '../../db/sql';

export type ReturnRow = typeof returnRequests.$inferSelect;
export interface ReturnAggregate {
  ret: ReturnRow; orderNumber: string; customerName: string;
  items: { orderItemId: number; quantity: number; title: string; image: string; unitPrice: number; sellerId: number; variantId: number }[];
}

export interface ReturnRepository {
  create(data: Omit<typeof returnRequests.$inferInsert, 'id' | 'createdAt'>, items: { orderItemId: number; quantity: number }[]): Promise<number>;
  aggregates(ids: number[]): Promise<ReturnAggregate[]>;
  list(filter: { userId?: number; status?: ReturnStatus; sellerId?: number }, page: PageRequest): Promise<{ ids: number[]; total: number }>;
  update(id: number, data: Partial<Pick<ReturnRow, 'status' | 'decisionNote' | 'resolvedAt'>>): Promise<void>;
  /** Quantity already requested (pending or refunded) per order item. */
  requestedQuantities(orderItemIds: number[]): Promise<Map<number, number>>;
  countByStatus(status: ReturnStatus, sellerId?: number): Promise<number>;
}

const sellerScope = (sellerId: number) =>
  sql`${returnRequests.id} IN (SELECT ri.return_id FROM return_items ri JOIN order_items oi ON oi.id = ri.order_item_id WHERE oi.seller_id = ${sellerId})`;

export class DrizzleReturnRepository implements ReturnRepository {
  constructor(private readonly db: DB) {}
  async create(data: Omit<typeof returnRequests.$inferInsert, 'id' | 'createdAt'>, items: { orderItemId: number; quantity: number }[]) {
    const { id } = await insertReturning(this.db, returnRequests, data);
    await this.db.insert(returnItems).values(items.map((i) => ({ ...i, returnId: id })));
    return id;
  }
  async aggregates(ids: number[]) {
    if (!ids.length) return [];
    const rows = await this.db.select({ r: returnRequests, orderNumber: orders.orderNumber, customerName: users.name }).from(returnRequests)
      .innerJoin(orders, eq(orders.id, returnRequests.orderId)).innerJoin(users, eq(users.id, returnRequests.userId))
      .where(inArray(returnRequests.id, ids));
    const items = await this.db.select({ returnId: returnItems.returnId, orderItemId: returnItems.orderItemId, quantity: returnItems.quantity, title: orderItems.title,
      image: orderItems.image, unitPrice: orderItems.unitPrice, sellerId: orderItems.sellerId, variantId: orderItems.variantId })
      .from(returnItems).innerJoin(orderItems, eq(orderItems.id, returnItems.orderItemId)).where(inArray(returnItems.returnId, ids));
    const byId = new Map(rows.map((r) => [r.r.id, r]));
    return ids.filter((id) => byId.has(id)).map((id) => {
      const r = byId.get(id)!;
      return { ret: r.r, orderNumber: r.orderNumber, customerName: r.customerName, items: items.filter((i) => i.returnId === id) };
    });
  }
  async list(f: { userId?: number; status?: ReturnStatus; sellerId?: number }, page: PageRequest) {
    const conds = [f.userId ? eq(returnRequests.userId, f.userId) : undefined, f.status ? eq(returnRequests.status, f.status) : undefined,
      f.sellerId ? sellerScope(f.sellerId) : undefined].filter(Boolean);
    const where = conds.length ? and(...conds) : undefined;
    const ids = (await this.db.select({ id: returnRequests.id }).from(returnRequests).where(where).orderBy(desc(returnRequests.id))
      .limit(page.pageSize).offset(offsetOf(page))).map((r) => r.id);
    return { ids, total: (await this.db.select({ c: count() }).from(returnRequests).where(where))[0]?.c ?? 0 };
  }
  async update(id: number, data: Partial<Pick<ReturnRow, 'status' | 'decisionNote' | 'resolvedAt'>>) {
    await this.db.update(returnRequests).set(data).where(eq(returnRequests.id, id));
  }
  async requestedQuantities(orderItemIds: number[]) {
    if (!orderItemIds.length) return new Map<number, number>();
    const rows = await this.db.select({ id: returnItems.orderItemId, q: sql<number>`sum(${returnItems.quantity})` }).from(returnItems)
      .innerJoin(returnRequests, eq(returnRequests.id, returnItems.returnId))
      .where(and(inArray(returnItems.orderItemId, orderItemIds), inArray(returnRequests.status, ['REQUESTED', 'APPROVED', 'REFUNDED'])))
      .groupBy(returnItems.orderItemId);
    return new Map(rows.map((r) => [r.id, r.q]));
  }
  async countByStatus(status: ReturnStatus, sellerId?: number) {
    return (await this.db.select({ c: count() }).from(returnRequests)
      .where(and(eq(returnRequests.status, status), sellerId ? sellerScope(sellerId) : undefined)))[0]?.c ?? 0;
  }
}
