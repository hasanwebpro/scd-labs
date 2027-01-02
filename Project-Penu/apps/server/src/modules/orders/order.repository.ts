import { and, count, desc, eq, inArray, like, or, sql, lte } from 'drizzle-orm';
import type { OrderStatus, PaymentStatus, ShipmentStatus } from '@temo/shared';
import type { DB } from '../../db/client';
import { orderItems, orders, payments, shipmentEvents, shipments, users } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';
import type { PurchaseHistory } from '../promotions/coupon.service';
import { insertReturning } from '../../db/sql';

export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
export type ShipmentRow = typeof shipments.$inferSelect;
export type ShipmentEventRow = typeof shipmentEvents.$inferSelect;
export type NewOrder = Omit<typeof orders.$inferInsert, 'id' | 'createdAt'>;
export type NewOrderItem = Omit<typeof orderItems.$inferInsert, 'id' | 'orderId'>;

export interface OrderAggregate { order: OrderRow; items: OrderItemRow[]; shipments: (ShipmentRow & { events: ShipmentEventRow[] })[]; payments: PaymentRow[]; customerName?: string }

export interface OrderListFilter { userId?: number; status?: OrderStatus; statuses?: OrderStatus[]; q?: string }

export interface OrderRepository extends PurchaseHistory {
  create(order: NewOrder, items: NewOrderItem[]): Promise<OrderRow>;
  findById(id: number): Promise<OrderRow | undefined>;
  /** Holds the row until the transaction ends, so competing requests take turns. */
  lockOrder(id: number): Promise<void>;
  aggregate(id: number): Promise<OrderAggregate | undefined>;
  aggregates(ids: number[]): Promise<OrderAggregate[]>;
  list(filter: OrderListFilter, page: PageRequest): Promise<{ ids: number[]; total: number }>;
  update(id: number, data: Partial<Omit<OrderRow, 'id'>>): Promise<void>;
  findItem(itemId: number): Promise<OrderItemRow | undefined>;
  updateItem(itemId: number, data: Partial<Pick<OrderItemRow, 'returnedQuantity' | 'shipmentId'>>): Promise<void>;
  addPayment(p: Omit<typeof payments.$inferInsert, 'id' | 'createdAt'>): Promise<PaymentRow>;
  createShipment(orderId: number, sellerId: number): Promise<ShipmentRow>;
  findShipment(id: number): Promise<ShipmentRow | undefined>;
  updateShipment(id: number, data: Partial<Omit<ShipmentRow, 'id'>>): Promise<void>;
  addShipmentEvent(shipmentId: number, e: { status: ShipmentStatus; description: string; location: string }): Promise<void>;
  shipmentsForOrder(orderId: number): Promise<ShipmentRow[]>;
  shipmentsInFlight(olderThanIso: string): Promise<ShipmentRow[]>;
  countByStatus(): Promise<Record<string, number>>;
  expiredUnpaid(olderThanIso: string): Promise<number[]>;
  setPaymentStatus(id: number, status: PaymentStatus): Promise<void>;
  sellerShipments(sellerId: number, status: ShipmentStatus | undefined, page: PageRequest): Promise<{ items: { shipmentId: number; orderId: number }[]; total: number }>;
  countPendingShipments(sellerId: number): Promise<number>;
}

export class DrizzleOrderRepository implements OrderRepository {
  constructor(private readonly db: DB) {}

  async create(order: NewOrder, items: NewOrderItem[]) {
    const row = await insertReturning(this.db, orders, order);
    await this.db.insert(orderItems).values(items.map((i) => ({ ...i, orderId: row.id })));
    return row;
  }
  async lockOrder(id: number) { await this.db.select({ id: orders.id }).from(orders).where(eq(orders.id, id)).for('update'); }
  async findById(id: number) { return (await this.db.select().from(orders).where(eq(orders.id, id)))[0]; }
  async aggregate(id: number) { return (await this.aggregates([id]))[0]; }
  async aggregates(ids: number[]) {
    if (!ids.length) return [];
    const os = await this.db.select({ o: orders, customerName: users.name }).from(orders).innerJoin(users, eq(users.id, orders.userId)).where(inArray(orders.id, ids));
    const items = await this.db.select().from(orderItems).where(inArray(orderItems.orderId, ids));
    const ships = await this.db.select().from(shipments).where(inArray(shipments.orderId, ids));
    const events = ships.length ? await this.db.select().from(shipmentEvents).where(inArray(shipmentEvents.shipmentId, ships.map((s) => s.id))).orderBy(desc(shipmentEvents.id)) : [];
    const pays = await this.db.select().from(payments).where(inArray(payments.orderId, ids)).orderBy(desc(payments.id));
    const byId = new Map(os.map((r) => [r.o.id, r]));
    return ids.filter((id) => byId.has(id)).map((id) => ({
      order: byId.get(id)!.o,
      customerName: byId.get(id)!.customerName,
      items: items.filter((i) => i.orderId === id),
      shipments: ships.filter((s) => s.orderId === id).map((s) => ({ ...s, events: events.filter((e) => e.shipmentId === s.id) })),
      payments: pays.filter((p) => p.orderId === id),
    }));
  }
  async list(f: OrderListFilter, page: PageRequest) {
    const conds = [
      f.userId ? eq(orders.userId, f.userId) : undefined,
      f.status ? eq(orders.status, f.status) : undefined,
      f.statuses?.length ? inArray(orders.status, f.statuses) : undefined,
      f.q ? or(like(orders.orderNumber, `%${f.q}%`), sql`${orders.id} IN (SELECT order_id FROM order_items WHERE title LIKE ${'%' + f.q + '%'})`) : undefined,
    ].filter(Boolean);
    const where = conds.length ? and(...conds) : undefined;
    const ids = (await this.db.select({ id: orders.id }).from(orders).where(where).orderBy(desc(orders.id)).limit(page.pageSize).offset(offsetOf(page))).map((r) => r.id);
    const total = (await this.db.select({ c: count() }).from(orders).where(where))[0]?.c ?? 0;
    return { ids, total };
  }
  async update(id: number, data: Partial<Omit<OrderRow, 'id'>>) { await this.db.update(orders).set(data).where(eq(orders.id, id)); }
  async setPaymentStatus(id: number, status: PaymentStatus) { await this.update(id, { paymentStatus: status }); }
  async findItem(itemId: number) { return (await this.db.select().from(orderItems).where(eq(orderItems.id, itemId)))[0]; }
  async updateItem(itemId: number, data: Partial<Pick<OrderItemRow, 'returnedQuantity' | 'shipmentId'>>) {
    await this.db.update(orderItems).set(data).where(eq(orderItems.id, itemId));
  }
  async addPayment(p: Omit<typeof payments.$inferInsert, 'id' | 'createdAt'>) { return await insertReturning(this.db, payments, p); }
  async createShipment(orderId: number, sellerId: number) { return await insertReturning(this.db, shipments, { orderId, sellerId }); }
  async findShipment(id: number) { return (await this.db.select().from(shipments).where(eq(shipments.id, id)))[0]; }
  async updateShipment(id: number, data: Partial<Omit<ShipmentRow, 'id'>>) { await this.db.update(shipments).set(data).where(eq(shipments.id, id)); }
  async addShipmentEvent(shipmentId: number, e: { status: ShipmentStatus; description: string; location: string }) {
    await this.db.insert(shipmentEvents).values({ shipmentId, ...e });
    await this.updateShipment(shipmentId, { lastEventAt: new Date().toISOString() });
  }
  async shipmentsForOrder(orderId: number) { return await this.db.select().from(shipments).where(eq(shipments.orderId, orderId)); }
  async shipmentsInFlight(olderThanIso: string) {
    return await this.db.select().from(shipments)
      .where(and(inArray(shipments.status, ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY']), lte(shipments.lastEventAt, olderThanIso)));
  }
  async countByStatus() {
    const rows = await this.db.select({ status: orders.status, c: count() }).from(orders).groupBy(orders.status);
    return Object.fromEntries(rows.map((r) => [r.status, r.c]));
  }
  async expiredUnpaid(olderThanIso: string) {
    return (await this.db.select({ id: orders.id }).from(orders)
      .where(and(eq(orders.status, 'PENDING_PAYMENT'), lte(orders.createdAt, olderThanIso)))).map((r) => r.id);
  }
  async sellerShipments(sellerId: number, status: ShipmentStatus | undefined, page: PageRequest) {
    const where = and(eq(shipments.sellerId, sellerId), status ? eq(shipments.status, status) : sql`${shipments.status} <> 'CANCELLED'`);
    const items = await this.db.select({ shipmentId: shipments.id, orderId: shipments.orderId }).from(shipments).where(where)
      .orderBy(desc(shipments.id)).limit(page.pageSize).offset(offsetOf(page));
    return { items, total: (await this.db.select({ c: count() }).from(shipments).where(where))[0]?.c ?? 0 };
  }
  async countPendingShipments(sellerId: number) {
    return (await this.db.select({ c: count() }).from(shipments).where(and(eq(shipments.sellerId, sellerId), eq(shipments.status, 'PENDING'))))[0]?.c ?? 0;
  }
  async hasPaidOrders(userId: number) {
    return !!(await this.db.select({ id: orders.id }).from(orders)
      .where(and(eq(orders.userId, userId), inArray(orders.paymentStatus, ['PAID', 'COD_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED']))).limit(1))[0];
  }
}
