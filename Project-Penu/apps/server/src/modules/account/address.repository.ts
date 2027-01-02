import { and, asc, desc, eq } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { addresses } from '../../db/schema';
import { insertReturning } from '../../db/sql';

export type AddressRow = typeof addresses.$inferSelect;
export type AddressInput = Omit<typeof addresses.$inferInsert, 'id' | 'userId' | 'createdAt'>;

export interface AddressRepository {
  listForUser(userId: number): Promise<AddressRow[]>;
  findForUser(userId: number, id: number): Promise<AddressRow | undefined>;
  create(userId: number, data: AddressInput): Promise<AddressRow>;
  update(userId: number, id: number, data: AddressInput): Promise<void>;
  delete(userId: number, id: number): Promise<void>;
  clearDefault(userId: number): Promise<void>;
}

export class DrizzleAddressRepository implements AddressRepository {
  constructor(private readonly db: DB) {}
  async listForUser(userId: number) {
    return await this.db.select().from(addresses).where(eq(addresses.userId, userId)).orderBy(desc(addresses.isDefault), asc(addresses.id));
  }
  async findForUser(userId: number, id: number) {
    return (await this.db.select().from(addresses).where(and(eq(addresses.userId, userId), eq(addresses.id, id))))[0];
  }
  async create(userId: number, data: AddressInput) { return await insertReturning(this.db, addresses, { ...data, userId }); }
  async update(userId: number, id: number, data: AddressInput) {
    await this.db.update(addresses).set(data).where(and(eq(addresses.userId, userId), eq(addresses.id, id)));
  }
  async delete(userId: number, id: number) { await this.db.delete(addresses).where(and(eq(addresses.userId, userId), eq(addresses.id, id))); }
  async clearDefault(userId: number) { await this.db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId)); }
}
