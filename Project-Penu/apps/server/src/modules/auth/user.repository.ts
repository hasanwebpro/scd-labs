import { and, count, desc, eq, like, or, sql, gt } from 'drizzle-orm';
import type { Role, UserStatus } from '@temo/shared';
import type { DB } from '../../db/client';
import { sessions, users } from '../../db/schema';
import type { CreditWallet } from '../../infrastructure/payments/creditBalanceGateway';
import { offsetOf, type PageRequest } from '../../core/pagination';
import { insertReturning } from '../../db/sql';

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;

export interface UserRepository extends CreditWallet {
  findById(id: number): Promise<UserRow | undefined>;
  findByEmail(email: string): Promise<UserRow | undefined>;
  create(data: { name: string; email: string; passwordHash: string; role?: Role }): Promise<UserRow>;
  update(id: number, data: Partial<Pick<UserRow, 'name' | 'phone' | 'passwordHash' | 'role' | 'status'>>): Promise<void>;
  list(filter: { q?: string; role?: Role; status?: UserStatus }, page: PageRequest): Promise<{ items: UserRow[]; total: number }>;
  count(): Promise<number>;
}

export interface SessionRepository {
  create(data: { userId: number; tokenHash: string; userAgent: string | null; expiresAt: string }): Promise<void>;
  findValid(tokenHash: string, nowIso: string): Promise<SessionRow | undefined>;
  delete(tokenHash: string): Promise<void>;
  deleteForUser(userId: number, exceptTokenHash?: string): Promise<void>;
}

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: DB) {}
  async findById(id: number) { return (await this.db.select().from(users).where(eq(users.id, id)))[0]; }
  async findByEmail(email: string) { return (await this.db.select().from(users).where(eq(users.email, email.toLowerCase())))[0]; }
  async create(data: { name: string; email: string; passwordHash: string; role?: Role }) {
    return await insertReturning(this.db, users, { ...data, email: data.email.toLowerCase() });
  }
  async update(id: number, data: Partial<Pick<UserRow, 'name' | 'phone' | 'passwordHash' | 'role' | 'status'>>) {
    await this.db.update(users).set(data).where(eq(users.id, id));
  }
  async list(filter: { q?: string; role?: Role; status?: UserStatus }, page: PageRequest) {
    const conds = [
      filter.q ? or(like(users.name, `%${filter.q}%`), like(users.email, `%${filter.q}%`)) : undefined,
      filter.role ? eq(users.role, filter.role) : undefined,
      filter.status ? eq(users.status, filter.status) : undefined,
    ].filter(Boolean);
    const where = conds.length ? and(...conds) : undefined;
    const items = await this.db.select().from(users).where(where).orderBy(desc(users.id)).limit(page.pageSize).offset(offsetOf(page));
    const total = (await this.db.select({ c: count() }).from(users).where(where))[0]?.c ?? 0;
    return { items, total };
  }
  async count() { return (await this.db.select({ c: count() }).from(users))[0]?.c ?? 0; }
  async lockUser(userId: number) { await this.db.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update'); }
  async getBalance(userId: number) { return (await this.findById(userId))?.creditBalance ?? 0; }
  async adjustBalance(userId: number, delta: number) {
    await this.db.update(users).set({ creditBalance: sql`${users.creditBalance} + ${delta}` }).where(eq(users.id, userId));
  }
}

export class DrizzleSessionRepository implements SessionRepository {
  constructor(private readonly db: DB) {}
  async create(data: { userId: number; tokenHash: string; userAgent: string | null; expiresAt: string }) {
    await this.db.insert(sessions).values(data);
  }
  async findValid(tokenHash: string, nowIso: string) {
    return (await this.db.select().from(sessions).where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, nowIso))))[0];
  }
  async delete(tokenHash: string) { await this.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)); }
  async deleteForUser(userId: number, exceptTokenHash?: string) {
    const cond = exceptTokenHash
      ? and(eq(sessions.userId, userId), sql`${sessions.tokenHash} <> ${exceptTokenHash}`)
      : eq(sessions.userId, userId);
    await this.db.delete(sessions).where(cond);
  }
}
