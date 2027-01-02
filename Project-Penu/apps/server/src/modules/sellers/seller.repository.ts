import { and, count, desc, eq, like, sql } from 'drizzle-orm';
import type { SellerStatus } from '@temo/shared';
import type { DB } from '../../db/client';
import { products, sellers, users } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';
import { insertReturning } from '../../db/sql';

export type SellerRow = typeof sellers.$inferSelect;
export interface SellerWithStats extends SellerRow { productCount: number; totalSold: number; ownerEmail?: string }

export interface SellerRepository {
  findById(id: number): Promise<SellerRow | undefined>;
  findByUserId(userId: number): Promise<SellerRow | undefined>;
  findBySlug(slug: string): Promise<SellerRow | undefined>;
  slugExists(slug: string): Promise<boolean>;
  create(data: { userId: number; storeName: string; slug: string; description: string; status?: SellerStatus }): Promise<SellerRow>;
  update(id: number, data: Partial<Pick<SellerRow, 'storeName' | 'description' | 'status' | 'rating'>>): Promise<void>;
  list(filter: { q?: string; status?: SellerStatus }, page: PageRequest): Promise<{ items: SellerWithStats[]; total: number }>;
  countByStatus(status?: SellerStatus): Promise<number>;
  refreshRating(sellerId: number): Promise<void>;
}

export class DrizzleSellerRepository implements SellerRepository {
  constructor(private readonly db: DB) {}
  async findById(id: number) { return (await this.db.select().from(sellers).where(eq(sellers.id, id)))[0]; }
  async findByUserId(userId: number) { return (await this.db.select().from(sellers).where(eq(sellers.userId, userId)))[0]; }
  async findBySlug(slug: string) { return (await this.db.select().from(sellers).where(eq(sellers.slug, slug)))[0]; }
  async slugExists(slug: string) { return !!await this.findBySlug(slug); }
  async create(data: { userId: number; storeName: string; slug: string; description: string; status?: SellerStatus }) {
    return await insertReturning(this.db, sellers, data);
  }
  async update(id: number, data: Partial<Pick<SellerRow, 'storeName' | 'description' | 'status' | 'rating'>>) {
    await this.db.update(sellers).set(data).where(eq(sellers.id, id));
  }
  async list(filter: { q?: string; status?: SellerStatus }, page: PageRequest) {
    const conds = [filter.q ? like(sellers.storeName, `%${filter.q}%`) : undefined, filter.status ? eq(sellers.status, filter.status) : undefined].filter(Boolean);
    const where = conds.length ? and(...conds) : undefined;
    const items = (await this.db
      .select({
        seller: sellers,
        ownerEmail: users.email,
        productCount: sql<number>`(select count(*) from ${products} p where p.seller_id = ${sellers.id})`,
        totalSold: sql<number>`(select coalesce(sum(p.sold_count),0) from ${products} p where p.seller_id = ${sellers.id})`,
      })
      .from(sellers).innerJoin(users, eq(users.id, sellers.userId))
      .where(where).orderBy(desc(sellers.id)).limit(page.pageSize).offset(offsetOf(page)))
      .map((r) => ({ ...r.seller, ownerEmail: r.ownerEmail, productCount: r.productCount, totalSold: r.totalSold }));
    const total = (await this.db.select({ c: count() }).from(sellers).where(where))[0]?.c ?? 0;
    return { items, total };
  }
  async countByStatus(status?: SellerStatus) {
    return (await this.db.select({ c: count() }).from(sellers).where(status ? eq(sellers.status, status) : undefined))[0]?.c ?? 0;
  }
  async refreshRating(sellerId: number) {
    const r = (await this.db.select({ avg: sql<number>`coalesce(avg(${products.rating}),0)` }).from(products)
      .where(and(eq(products.sellerId, sellerId), sql`${products.reviewCount} > 0`)))[0];
    await this.update(sellerId, { rating: Math.round((r?.avg ?? 0) * 10) / 10 });
  }
}
