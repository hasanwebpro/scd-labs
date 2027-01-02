import { and, asc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { ProductStatus, SellerStatus, SortOption } from '@temo/shared';
import type { DB } from '../../db/client';
import { inventoryMovements, productVariants, products, reviews, sellers } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';
import { queryRows, insertReturning } from '../../db/sql';
import { toSqlDate } from '../../db/schema';

export type ProductRow = typeof products.$inferSelect;
export type VariantRow = typeof productVariants.$inferSelect;
export type ProductWithSeller = ProductRow & { sellerName: string; sellerStatus: SellerStatus };

export interface ProductSearchFilter extends PageRequest {
  q?: string;
  categoryIds?: number[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  freeShipping?: boolean;
  onSale?: boolean;
  sellerId?: number;
  sort: SortOption;
  /** Public storefront: only ACTIVE products of ACTIVE sellers. Back-office: any. */
  publicOnly: boolean;
  status?: ProductStatus;
  excludeIds?: number[];
  /** How strongly the shopper likes each category (personalised feed). */
  categoryWeights?: { categoryId: number; weight: number }[];
}

export interface ProductWriteData {
  title: string; slug: string; description: string; categoryId: number; images: string[]; tags: string[];
  freeShipping: boolean; status: ProductStatus;
}

export interface ProductRepository {
  search(filter: ProductSearchFilter, nowIso: string): Promise<{ ids: number[]; total: number }>;
  findWithSellerByIds(ids: number[]): Promise<ProductWithSeller[]>;
  findById(id: number): Promise<ProductRow | undefined>;
  findBySlug(slug: string): Promise<ProductRow | undefined>;
  slugExists(slug: string, exceptId?: number): Promise<boolean>;
  variantsFor(productIds: number[]): Promise<VariantRow[]>;
  findVariant(variantId: number): Promise<VariantRow | undefined>;
  findVariantsByIds(ids: number[]): Promise<VariantRow[]>;
  skuTaken(sku: string, exceptVariantId?: number): Promise<boolean>;
  ratingBreakdown(productId: number): Promise<Record<number, number>>;
  create(sellerId: number, data: ProductWriteData): Promise<ProductRow>;
  update(id: number, data: Partial<ProductWriteData>): Promise<void>;
  insertVariant(productId: number, v: Omit<VariantRow, 'id' | 'productId' | 'isActive'>): Promise<VariantRow>;
  updateVariant(id: number, v: Partial<Omit<VariantRow, 'id' | 'productId'>>): Promise<void>;
  /** Atomic stock change; returns false (and changes nothing) if stock would go negative. */
  adjustStock(variantId: number, delta: number, reason: string, referenceId?: number | null): Promise<boolean>;
  incrementSold(productId: number, qty: number): Promise<void>;
  refreshRating(productId: number): Promise<void>;
  countByStatus(status?: ProductStatus): Promise<number>;
  lowStockCount(sellerId: number, threshold: number): Promise<number>;
  idsBySeller(sellerId: number): Promise<number[]>;
}

/** Effective (flash-deal aware) minimum price of a product, as an SQL expression. */
const effectivePriceSql = (nowIso: string) => sql`(
  SELECT MIN(CASE WHEN fd.id IS NOT NULL AND fd.deal_price < v.price THEN fd.deal_price ELSE v.price END)
  FROM product_variants v
  LEFT JOIN flash_deals fd ON fd.variant_id = v.id AND fd.starts_at <= ${nowIso} AND fd.ends_at > ${nowIso} AND fd.sold_count < fd.quantity_limit
  WHERE v.product_id = p.id AND v.is_active = 1)`;

/** Turns free text into a safe MySQL boolean-mode query: every word required, matched by prefix. */
export const toFtsQuery = (q: string): string | null => {
  // MySQL has no word stemmer, so a plural is searched by its singular prefix ("dresses" -> "dress*").
  const singular = (t: string) => (/(ss|ch|sh|x)es$/.test(t) ? t.slice(0, -2) : t.length > 3 && /[^s]s$/.test(t) ? t.slice(0, -1) : t);
  const tokens = q.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean).slice(0, 8).map(singular);
  return tokens.length ? tokens.map((t) => `+${t}*`).join(' ') : null;
};

/** Liked categories count most; sales and rating break ties. */
function interestScore(weights: { categoryId: number; weight: number }[]): SQL {
  const cases = weights.map((w) => sql`WHEN ${w.categoryId} THEN ${w.weight}`);
  return sql`(CASE p.category_id ${sql.join(cases, sql` `)} ELSE 0 END * 50 + p.sold_count * 0.02 + p.rating * 5)`;
}

export class DrizzleProductRepository implements ProductRepository {
  constructor(private readonly db: DB) {}

  async search(f: ProductSearchFilter, nowIso: string) {
    const at = toSqlDate(nowIso);
    const price = effectivePriceSql(at);
    const where: SQL[] = [sql`1 = 1`];
    const fts = f.q ? toFtsQuery(f.q) : null;
    if (f.q && !fts) return { ids: [], total: 0 };
    if (fts) where.push(sql`MATCH(p.title, p.description, p.search_tags) AGAINST (${fts} IN BOOLEAN MODE)`);
    if (f.publicOnly) where.push(sql`p.status = 'ACTIVE' AND s.status = 'ACTIVE'`);
    if (f.status) where.push(sql`p.status = ${f.status}`);
    if (f.categoryIds?.length) where.push(sql`p.category_id IN (${sql.join(f.categoryIds.map((id) => sql`${id}`), sql`, `)})`);
    if (f.sellerId) where.push(sql`p.seller_id = ${f.sellerId}`);
    if (f.minRating) where.push(sql`p.rating >= ${f.minRating}`);
    if (f.freeShipping) where.push(sql`p.free_shipping = 1`);
    if (f.excludeIds?.length) where.push(sql`p.id NOT IN (${sql.join(f.excludeIds.map((id) => sql`${id}`), sql`, `)})`);
    if (f.minPrice !== undefined) where.push(sql`${price} >= ${f.minPrice}`);
    if (f.maxPrice !== undefined) where.push(sql`${price} <= ${f.maxPrice}`);
    if (f.onSale) {
      where.push(sql`EXISTS (SELECT 1 FROM product_variants v LEFT JOIN flash_deals fd ON fd.variant_id = v.id
        AND fd.starts_at <= ${at} AND fd.ends_at > ${at} AND fd.sold_count < fd.quantity_limit
        WHERE v.product_id = p.id AND (v.compare_at_price > v.price OR fd.id IS NOT NULL))`);
    }
    const whereSql = sql.join(where, sql` AND `);
    const popularity = sql`(p.sold_count * 1.0 + p.rating * p.review_count * 20)`;
    const relevance = fts
      ? sql`(MATCH(p.title) AGAINST (${fts} IN BOOLEAN MODE) * 10 + MATCH(p.title, p.description, p.search_tags) AGAINST (${fts} IN BOOLEAN MODE)) DESC, ${popularity} DESC`
      : f.categoryWeights?.length ? sql`${interestScore(f.categoryWeights)} DESC, ${popularity} DESC` : sql`${popularity} DESC`;
    const order: Record<SortOption, SQL> = {
      relevance,
      best_selling: sql`p.sold_count DESC`,
      price_asc: sql`${price} ASC`,
      price_desc: sql`${price} DESC`,
      newest: sql`p.created_at DESC`,
      top_rated: sql`p.rating DESC, p.review_count DESC`,
    };
    const from = sql`FROM products p JOIN sellers s ON s.id = p.seller_id WHERE ${whereSql}`;
    const rows = await queryRows<{ id: number }>(this.db, sql`SELECT p.id ${from} ORDER BY ${order[f.sort]}, p.id DESC LIMIT ${sql.raw(String(f.pageSize))} OFFSET ${sql.raw(String(offsetOf(f)))}`);
    const total = (await queryRows<{ c: number }>(this.db, sql`SELECT COUNT(*) AS c ${from}`))[0]?.c ?? 0;
    return { ids: rows.map((r) => r.id), total };
  }

  async findWithSellerByIds(ids: number[]) {
    if (!ids.length) return [];
    const rows = await this.db.select({ p: products, sellerName: sellers.storeName, sellerStatus: sellers.status })
      .from(products).innerJoin(sellers, eq(sellers.id, products.sellerId)).where(inArray(products.id, ids));
    const byId = new Map(rows.map((r) => [r.p.id, { ...r.p, sellerName: r.sellerName, sellerStatus: r.sellerStatus }]));
    return ids.map((id) => byId.get(id)).filter((x): x is ProductWithSeller => !!x);
  }
  async findById(id: number) { return (await this.db.select().from(products).where(eq(products.id, id)))[0]; }
  async findBySlug(slug: string) { return (await this.db.select().from(products).where(eq(products.slug, slug)))[0]; }
  async slugExists(slug: string, exceptId?: number) {
    const row = await this.findBySlug(slug);
    return !!row && row.id !== exceptId;
  }
  async variantsFor(productIds: number[]) {
    if (!productIds.length) return [];
    return await this.db.select().from(productVariants).where(inArray(productVariants.productId, productIds)).orderBy(asc(productVariants.id));
  }
  async findVariant(variantId: number) { return (await this.db.select().from(productVariants).where(eq(productVariants.id, variantId)))[0]; }
  async findVariantsByIds(ids: number[]) {
    if (!ids.length) return [];
    return await this.db.select().from(productVariants).where(inArray(productVariants.id, ids));
  }
  async skuTaken(sku: string, exceptVariantId?: number) {
    const row = (await this.db.select({ id: productVariants.id }).from(productVariants).where(eq(productVariants.sku, sku)))[0];
    return !!row && row.id !== exceptVariantId;
  }
  async ratingBreakdown(productId: number) {
    const rows = await this.db.select({ rating: reviews.rating, c: sql<number>`count(*)` }).from(reviews)
      .where(eq(reviews.productId, productId)).groupBy(reviews.rating);
    const out: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    rows.forEach((r) => { out[r.rating] = r.c; });
    return out;
  }
  async create(sellerId: number, data: ProductWriteData) { return await insertReturning(this.db, products, { ...data, sellerId }); }
  async update(id: number, data: Partial<ProductWriteData>) {
    await this.db.update(products).set({ ...data, updatedAt: new Date().toISOString() }).where(eq(products.id, id));
  }
  async insertVariant(productId: number, v: Omit<VariantRow, 'id' | 'productId' | 'isActive'>) {
    return await insertReturning(this.db, productVariants, { ...v, productId });
  }
  async updateVariant(id: number, v: Partial<Omit<VariantRow, 'id' | 'productId'>>) {
    await this.db.update(productVariants).set(v).where(eq(productVariants.id, id));
  }
  async adjustStock(variantId: number, delta: number, reason: string, referenceId: number | null = null) {
    const res = await this.db.update(productVariants).set({ stock: sql`${productVariants.stock} + ${delta}` })
      .where(and(eq(productVariants.id, variantId), sql`${productVariants.stock} + ${delta} >= 0`));
    if (res[0].affectedRows === 0) return false;
    await this.db.insert(inventoryMovements).values({ variantId, delta, reason, referenceId });
    return true;
  }
  async incrementSold(productId: number, qty: number) {
    await this.db.update(products).set({ soldCount: sql`GREATEST(0, ${products.soldCount} + ${qty})` }).where(eq(products.id, productId));
  }
  async refreshRating(productId: number) {
    const r = (await this.db.select({ avg: sql<number>`coalesce(avg(${reviews.rating}),0)`, c: sql<number>`count(*)` })
      .from(reviews).where(eq(reviews.productId, productId)))[0];
    await this.db.update(products).set({ rating: Math.round((r?.avg ?? 0) * 10) / 10, reviewCount: r?.c ?? 0 }).where(eq(products.id, productId));
  }
  async countByStatus(status?: ProductStatus) {
    return (await this.db.select({ c: sql<number>`count(*)` }).from(products).where(status ? eq(products.status, status) : undefined))[0]?.c ?? 0;
  }
  async lowStockCount(sellerId: number, threshold: number) {
    return (await queryRows<{ c: number }>(this.db, sql`SELECT COUNT(*) AS c FROM product_variants v JOIN products p ON p.id = v.product_id
      WHERE p.seller_id = ${sellerId} AND p.status <> 'BANNED' AND v.is_active = 1 AND v.stock <= ${threshold}`))[0]?.c ?? 0;
  }
  async idsBySeller(sellerId: number) {
    return (await this.db.select({ id: products.id }).from(products).where(eq(products.sellerId, sellerId))).map((r) => r.id);
  }
}
