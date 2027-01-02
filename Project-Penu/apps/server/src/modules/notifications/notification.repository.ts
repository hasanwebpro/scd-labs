import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { NotificationType } from '@temo/shared';
import { offsetOf, type PageRequest } from '../../core/pagination';
import type { DB } from '../../db/client';
import { notifications, storeFollows, toSqlDate, wishlistItems } from '../../db/schema';

export type NotificationRow = typeof notifications.$inferSelect;
export interface Message { type: NotificationType; title: string; body: string; link?: string }

export interface NotificationRepository {
  add(userId: number, message: Message): Promise<void>;
  addForWishlist(productId: number, message: Message): Promise<void>;
  addForFollowers(sellerId: number, message: Message): Promise<void>;
  list(userId: number, page: PageRequest): Promise<{ items: NotificationRow[]; total: number }>;
  unread(userId: number): Promise<number>;
  markRead(userId: number, nowIso: string, ids?: number[]): Promise<void>;
}

export class DrizzleNotificationRepository implements NotificationRepository {
  constructor(private readonly db: DB) {}
  async add(userId: number, m: Message) { await this.db.insert(notifications).values({ userId, ...m }); }
  async addForWishlist(productId: number, m: Message) {
    await this.db.execute(sql`INSERT INTO ${notifications} (user_id, type, title, body, link)
      SELECT w.user_id, ${m.type}, ${m.title}, ${m.body}, ${m.link ?? null} FROM ${wishlistItems} w WHERE w.product_id = ${productId}`);
  }
  async addForFollowers(sellerId: number, m: Message) {
    await this.db.execute(sql`INSERT INTO ${notifications} (user_id, type, title, body, link)
      SELECT f.user_id, ${m.type}, ${m.title}, ${m.body}, ${m.link ?? null} FROM ${storeFollows} f WHERE f.seller_id = ${sellerId}`);
  }
  async list(userId: number, page: PageRequest) {
    const mine = eq(notifications.userId, userId);
    const items = await this.db.select().from(notifications).where(mine).orderBy(desc(notifications.id)).limit(page.pageSize).offset(offsetOf(page));
    return { items, total: (await this.db.select({ c: count() }).from(notifications).where(mine))[0]?.c ?? 0 };
  }
  async unread(userId: number) {
    return (await this.db.select({ c: count() }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt))))[0]?.c ?? 0;
  }
  async markRead(userId: number, nowIso: string, ids?: number[]) {
    if (ids && !ids.length) return;
    await this.db.update(notifications).set({ readAt: sql`${toSqlDate(nowIso)}` })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt), ids ? inArray(notifications.id, ids) : undefined));
  }
}
