import { slugify, type Paginated, type ProductCardDTO, type ProductDetailDTO, type ProductInput, type ProductStatus, type VariantDTO } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { BusinessRuleError, ConflictError, ForbiddenError, NotFoundError } from '../../core/errors';
import type { PageRequest } from '../../core/pagination';
import type { UnitOfWork } from '../../db/transaction';
import type { CatalogService } from '../catalog/catalog.service';
import type { CategoryRepository } from '../catalog/category.repository';
import type { ProductCardAssembler } from '../catalog/productCardAssembler';
import type { Notifier } from '../notifications/notification.service';
import type { ProductRepository } from '../catalog/product.repository';

/** Seller Center catalogue management: listings, variants (SKUs), pricing and inventory. */
export class SellerProductService {
  constructor(
    private readonly products: ProductRepository,
    private readonly categories: CategoryRepository,
    private readonly catalog: CatalogService,
    private readonly assembler: ProductCardAssembler,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly notifier: Notifier,
  ) {}

  async list(sellerId: number | null, filter: { q?: string; status?: ProductStatus }, page: PageRequest): Promise<Paginated<ProductCardDTO & { variants: VariantDTO[] }>> {
    const res = await this.products.search({ q: filter.q, sellerId: sellerId ?? undefined, status: filter.status, sort: 'newest', publicOnly: false, ...page }, this.clock.now().toISOString());
    const cards = await this.assembler.cards(res.ids);
    const variants = await this.products.variantsFor(res.ids);
    return {
      items: cards.map((c) => ({ ...c, variants: variants.filter((v) => v.productId === c.id).map((v) => ({
        id: v.id, sku: v.sku, attributes: v.attributes, price: v.price, compareAtPrice: v.compareAtPrice, stock: v.stock, effectivePrice: v.price, flashDeal: null,
      })) })),
      total: res.total, page: page.page, pageSize: page.pageSize, totalPages: Math.max(1, Math.ceil(res.total / page.pageSize)),
    };
  }

  async get(sellerId: number | null, productId: number): Promise<ProductDetailDTO> {
    await this.ownedProduct(sellerId, productId);
    return await this.catalog.productDetail(String(productId), null, { includeHidden: true });
  }

  async create(sellerId: number, input: ProductInput): Promise<ProductDetailDTO> {
    const id = await this.uow.run(async () => {
      await this.validate(input);
      const product = await this.products.create(sellerId, { ...this.productFields(input), slug: await this.uniqueSlug(input.title) });
      for (const v of input.variants) await this.products.insertVariant(product.id, { sku: v.sku, attributes: v.attributes, price: v.price, compareAtPrice: v.compareAtPrice ?? null, stock: v.stock });
      if (input.status === 'ACTIVE') await this.notifier.newListing(product);
      return product.id;
    });
    return await this.get(sellerId, id);
  }

  async update(sellerId: number | null, productId: number, input: ProductInput): Promise<ProductDetailDTO> {
    await this.uow.run(async () => {
      const product = await this.ownedProduct(sellerId, productId);
      if (product.status === 'BANNED') throw new BusinessRuleError('This listing was removed by Penu and cannot be edited');
      await this.validate(input, productId);
      const slug = product.title === input.title ? product.slug : await this.uniqueSlug(input.title, productId);
      await this.products.update(productId, { ...this.productFields(input), slug });
      const existing = await this.products.variantsFor([productId]);
      const keep = new Set<number>();
      let dropped: number | null = null;
      for (const v of input.variants) {
        const match = v.id ? existing.find((e) => e.id === v.id) : undefined;
        if (v.id && !match) throw new BusinessRuleError('Variant does not belong to this product');
        if (match) {
          keep.add(match.id);
          if (v.price < match.price) dropped = Math.min(dropped ?? v.price, v.price);
          await this.products.updateVariant(match.id, { sku: v.sku, attributes: v.attributes, price: v.price, compareAtPrice: v.compareAtPrice ?? null, isActive: true });
          if (v.stock !== match.stock) await this.products.adjustStock(match.id, v.stock - match.stock, 'SELLER_EDIT');
        } else {
          keep.add((await this.products.insertVariant(productId, { sku: v.sku, attributes: v.attributes, price: v.price, compareAtPrice: v.compareAtPrice ?? null, stock: v.stock })).id);
        }
      }
      // Variants removed from the form are deactivated (not deleted) to preserve order history.
      for (const e of existing.filter((e) => !keep.has(e.id))) await this.products.updateVariant(e.id, { isActive: false });
      if (dropped !== null && input.status === 'ACTIVE') await this.notifier.priceDropped({ id: productId, title: input.title, slug }, dropped);
    });
    return await this.get(sellerId, productId);
  }

  async setStatus(sellerId: number | null, productId: number, status: 'ACTIVE' | 'INACTIVE' | 'DRAFT'): Promise<void> {
    const p = await this.ownedProduct(sellerId, productId);
    if (p.status === 'BANNED') throw new BusinessRuleError('This listing was removed by Penu');
    await this.products.update(productId, { status });
  }

  async adjustStock(sellerId: number, variantId: number, delta: number, reason?: string): Promise<number> {
    const v = await this.ownedVariant(sellerId, variantId);
    if (!await this.products.adjustStock(variantId, delta, reason ? `SELLER: ${reason}` : 'SELLER_ADJUSTMENT')) throw new BusinessRuleError('Stock cannot go below zero');
    return v.stock + delta;
  }

  async updatePrice(sellerId: number, variantId: number, price: number, compareAtPrice: number | null | undefined): Promise<void> {
    const v = await this.ownedVariant(sellerId, variantId);
    if (compareAtPrice && compareAtPrice <= price) throw new BusinessRuleError('Original price must be higher than the selling price');
    await this.uow.run(async () => {
      await this.products.updateVariant(variantId, { price, compareAtPrice: compareAtPrice ?? null });
      const product = (await this.products.findById(v.productId))!;
      if (price < v.price && product.status === 'ACTIVE') await this.notifier.priceDropped(product, price);
    });
  }

  private async ownedProduct(sellerId: number | null, productId: number) {
    const p = await this.products.findById(productId);
    if (!p) throw new NotFoundError('Product');
    if (sellerId !== null && p.sellerId !== sellerId) throw new ForbiddenError();
    return p;
  }
  private async ownedVariant(sellerId: number, variantId: number) {
    const v = await this.products.findVariant(variantId);
    if (!v) throw new NotFoundError('Variant');
    await this.ownedProduct(sellerId, v.productId);
    return v;
  }
  private async validate(input: ProductInput, productId?: number) {
    if (!await this.categories.findById(input.categoryId)) throw new BusinessRuleError('Choose a valid category');
    const skus = new Set<string>();
    const existing = productId ? await this.products.variantsFor([productId]) : [];
    for (const v of input.variants) {
      if (skus.has(v.sku)) throw new BusinessRuleError(`Duplicate SKU ${v.sku}`);
      skus.add(v.sku);
      const own = existing.find((e) => e.sku === v.sku);
      if (!own && await this.products.skuTaken(v.sku)) throw new ConflictError(`SKU ${v.sku} is already used`);
      if (v.compareAtPrice && v.compareAtPrice <= v.price) throw new BusinessRuleError(`Original price of ${v.sku} must be higher than its selling price`);
    }
  }
  private productFields(input: ProductInput) {
    return { title: input.title, description: input.description, categoryId: input.categoryId, images: input.images, tags: input.tags, freeShipping: input.freeShipping, status: input.status };
  }
  private async uniqueSlug(title: string, exceptId?: number) {
    const base = slugify(title) || 'product';
    let slug = base;
    for (let i = 2; await this.products.slugExists(slug, exceptId); i++) slug = `${base}-${i}`;
    return slug;
  }
}
