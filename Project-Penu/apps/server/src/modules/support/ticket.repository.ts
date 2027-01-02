import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import type { TicketStatus } from '@temo/shared';
import type { DB } from '../../db/client';
import { orders, supportTickets, ticketMessages, users } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';
import { insertReturning } from '../../db/sql';

export type TicketRow = typeof supportTickets.$inferSelect & { customerName: string; orderNumber: string | null; lastMessage: string | null };
export type MessageRow = typeof ticketMessages.$inferSelect & { authorName: string };

export interface TicketRepository {
  create(data: { userId: number; orderId: number | null; subject: string; category: TicketRow['category'] }): Promise<number>;
  find(id: number): Promise<TicketRow | undefined>;
  list(filter: { userId?: number; status?: TicketStatus }, page: PageRequest): Promise<{ items: TicketRow[]; total: number }>;
  messages(ticketId: number): Promise<MessageRow[]>;
  addMessage(ticketId: number, authorId: number, isStaff: boolean, body: string): Promise<void>;
  setStatus(id: number, status: TicketStatus): Promise<void>;
  countOpen(): Promise<number>;
}

export class DrizzleTicketRepository implements TicketRepository {
  constructor(private readonly db: DB) {}
  private base() {
    return this.db.select({
      t: supportTickets, customerName: users.name, orderNumber: orders.orderNumber,
      lastMessage: sql<string | null>`(SELECT body FROM ticket_messages m WHERE m.ticket_id = ${supportTickets.id} ORDER BY m.id DESC LIMIT 1)`,
    }).from(supportTickets).innerJoin(users, eq(users.id, supportTickets.userId)).leftJoin(orders, eq(orders.id, supportTickets.orderId));
  }
  private map = (r: { t: typeof supportTickets.$inferSelect; customerName: string; orderNumber: string | null; lastMessage: string | null }): TicketRow =>
    ({ ...r.t, customerName: r.customerName, orderNumber: r.orderNumber, lastMessage: r.lastMessage });
  async create(data: { userId: number; orderId: number | null; subject: string; category: TicketRow['category'] }) {
    return (await insertReturning(this.db, supportTickets, data)).id;
  }
  async find(id: number) { const r = (await this.base().where(eq(supportTickets.id, id)))[0]; return r ? this.map(r) : undefined; }
  async list(f: { userId?: number; status?: TicketStatus }, page: PageRequest) {
    const where = and(f.userId ? eq(supportTickets.userId, f.userId) : undefined, f.status ? eq(supportTickets.status, f.status) : undefined);
    const items = (await this.base().where(where).orderBy(desc(supportTickets.updatedAt)).limit(page.pageSize).offset(offsetOf(page))).map(this.map);
    return { items, total: (await this.db.select({ c: count() }).from(supportTickets).where(where))[0]?.c ?? 0 };
  }
  async messages(ticketId: number) {
    return (await this.db.select({ m: ticketMessages, authorName: users.name }).from(ticketMessages).innerJoin(users, eq(users.id, ticketMessages.authorId))
      .where(eq(ticketMessages.ticketId, ticketId)).orderBy(asc(ticketMessages.id))).map((r) => ({ ...r.m, authorName: r.authorName }));
  }
  async addMessage(ticketId: number, authorId: number, isStaff: boolean, body: string) {
    await this.db.insert(ticketMessages).values({ ticketId, authorId, isStaff, body });
    await this.db.update(supportTickets).set({ updatedAt: new Date().toISOString() }).where(eq(supportTickets.id, ticketId));
  }
  async setStatus(id: number, status: TicketStatus) {
    await this.db.update(supportTickets).set({ status, updatedAt: new Date().toISOString() }).where(eq(supportTickets.id, id));
  }
  async countOpen() { return (await this.db.select({ c: count() }).from(supportTickets).where(inArray(supportTickets.status, ['OPEN'])))[0]?.c ?? 0; }
}
