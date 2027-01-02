import { asc, eq } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { categories } from '../../db/schema';
import { insertReturning } from '../../db/sql';

export type CategoryRow = typeof categories.$inferSelect;

export interface CategoryRepository {
  all(): Promise<CategoryRow[]>;
  findById(id: number): Promise<CategoryRow | undefined>;
  findBySlug(slug: string): Promise<CategoryRow | undefined>;
  create(data: { name: string; slug: string; icon: string; parentId: number | null }): Promise<CategoryRow>;
  update(id: number, data: { name: string; icon: string; parentId: number | null }): Promise<void>;
}

export class DrizzleCategoryRepository implements CategoryRepository {
  constructor(private readonly db: DB) {}
  async all() { return await this.db.select().from(categories).orderBy(asc(categories.id)); }
  async findById(id: number) { return (await this.db.select().from(categories).where(eq(categories.id, id)))[0]; }
  async findBySlug(slug: string) { return (await this.db.select().from(categories).where(eq(categories.slug, slug)))[0]; }
  async create(data: { name: string; slug: string; icon: string; parentId: number | null }) { return await insertReturning(this.db, categories, data); }
  async update(id: number, data: { name: string; icon: string; parentId: number | null }) { await this.db.update(categories).set(data).where(eq(categories.id, id)); }
}
