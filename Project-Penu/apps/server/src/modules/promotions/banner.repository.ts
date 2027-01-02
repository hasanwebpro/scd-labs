import { asc, eq } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { banners } from '../../db/schema';
import { insertReturning } from '../../db/sql';

export type BannerRow = typeof banners.$inferSelect;
export type BannerWrite = Omit<typeof banners.$inferInsert, 'id' | 'createdAt'>;

export interface BannerRepository {
  list(activeOnly: boolean): Promise<BannerRow[]>;
  findById(id: number): Promise<BannerRow | undefined>;
  create(data: BannerWrite): Promise<BannerRow>;
  update(id: number, data: BannerWrite): Promise<void>;
  delete(id: number): Promise<void>;
}
export class DrizzleBannerRepository implements BannerRepository {
  constructor(private readonly db: DB) {}
  async list(activeOnly: boolean) {
    return await this.db.select().from(banners).where(activeOnly ? eq(banners.isActive, true) : undefined).orderBy(asc(banners.position), asc(banners.id));
  }
  async findById(id: number) { return (await this.db.select().from(banners).where(eq(banners.id, id)))[0]; }
  async create(data: BannerWrite) { return await insertReturning(this.db, banners, data); }
  async update(id: number, data: BannerWrite) { await this.db.update(banners).set(data).where(eq(banners.id, id)); }
  async delete(id: number) { await this.db.delete(banners).where(eq(banners.id, id)); }
}
