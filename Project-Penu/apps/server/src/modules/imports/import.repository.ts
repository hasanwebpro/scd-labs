import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { offsetOf, type PageRequest } from '../../core/pagination';
import type { DB } from '../../db/client';
import { importedProducts } from '../../db/schema';

export type ImportRow = typeof importedProducts.$inferSelect;

export interface ImportRepository {
  find(productId: number): Promise<ImportRow | undefined>;
  findByExternalIds(source: string, externalIds: string[]): Promise<ImportRow[]>;
  add(row: typeof importedProducts.$inferInsert): Promise<void>;
  update(productId: number, data: Partial<Pick<ImportRow, 'pricePkr' | 'lastCheckedAt'>>): Promise<void>;
  list(page: PageRequest): Promise<{ items: ImportRow[]; total: number }>;
}

export class DrizzleImportRepository implements ImportRepository {
  constructor(private readonly db: DB) {}
  async find(productId: number) { return (await this.db.select().from(importedProducts).where(eq(importedProducts.productId, productId)))[0]; }
  async findByExternalIds(source: string, externalIds: string[]) {
    if (!externalIds.length) return [];
    return await this.db.select().from(importedProducts).where(and(eq(importedProducts.source, source), inArray(importedProducts.externalId, externalIds)));
  }
  async add(row: typeof importedProducts.$inferInsert) { await this.db.insert(importedProducts).values(row); }
  async update(productId: number, data: Partial<Pick<ImportRow, 'pricePkr' | 'lastCheckedAt'>>) {
    await this.db.update(importedProducts).set(data).where(eq(importedProducts.productId, productId));
  }
  async list(page: PageRequest) {
    const items = await this.db.select().from(importedProducts).orderBy(desc(importedProducts.productId)).limit(page.pageSize).offset(offsetOf(page));
    return { items, total: (await this.db.select({ c: count() }).from(importedProducts))[0]?.c ?? 0 };
  }
}
