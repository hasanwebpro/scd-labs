import { discountPercent, type CategoryDTO, type ProductCardDTO, type ProductDetailDTO, type SellerDTO, type VariantDTO } from '@temo/shared';
import type { FlashDealRow } from '../promotions/flashDeal.repository';
import { effectivePrice, toFlashDealDTO } from './pricing';
import type { ProductWithSeller, VariantRow } from './product.repository';

/**
 * Maps persistence rows to API DTOs (Presenter). Kept separate from queries so the
 * same mapping is reused by search, feeds, wishlist, seller and admin views.
 */
export class ProductPresenter {
  constructor(private readonly now: () => Date) {}

  variant(v: VariantRow, deal: FlashDealRow | undefined): VariantDTO {
    const eff = effectivePrice(v, deal);
    return {
      id: v.id, sku: v.sku, attributes: v.attributes, price: v.price, compareAtPrice: v.compareAtPrice, stock: v.stock,
      effectivePrice: eff.price, flashDeal: deal ? toFlashDealDTO(deal, this.now()) : null,
    };
  }

  card(p: ProductWithSeller, variants: VariantRow[], deals: FlashDealRow[]): ProductCardDTO {
    const active = variants.filter((v) => v.isActive);
    const pool = active.length ? active : variants;
    const priced = pool.map((v) => ({ v, deal: deals.find((d) => d.variantId === v.id), eff: effectivePrice(v, deals.find((d) => d.variantId === v.id)) }));
    const inStock = priced.filter((x) => x.v.stock > 0);
    const best = (inStock.length ? inStock : priced).sort((a, b) => a.eff.price - b.eff.price)[0];
    const price = best?.eff.price ?? 0;
    const compareAt = best?.eff.compareAt ?? null;
    return {
      id: p.id, title: p.title, slug: p.slug, image: p.images[0] ?? '', price, compareAtPrice: compareAt,
      discountPercent: discountPercent(price, compareAt), rating: p.rating, reviewCount: p.reviewCount, soldCount: p.soldCount,
      freeShipping: p.freeShipping, stock: pool.reduce((s, v) => s + v.stock, 0), defaultVariantId: best?.v.id ?? 0,
      variantCount: pool.length, flashDeal: best?.deal ? toFlashDealDTO(best.deal, this.now()) : null, sellerName: p.sellerName,
      status: p.status,
    };
  }

  detail(
    p: ProductWithSeller, variants: VariantRow[], deals: FlashDealRow[],
    extra: { category: CategoryDTO; seller: SellerDTO; ratingBreakdown: Record<number, number>; inWishlist: boolean; source: ProductDetailDTO['source'] },
  ): ProductDetailDTO {
    const active = variants.filter((v) => v.isActive);
    const options = new Map<string, Set<string>>();
    active.forEach((v) => Object.entries(v.attributes).forEach(([k, val]) => {
      if (!options.has(k)) options.set(k, new Set());
      options.get(k)!.add(val);
    }));
    return {
      ...this.card(p, variants, deals),
      description: p.description, images: p.images, tags: p.tags, createdAt: p.createdAt,
      variants: active.map((v) => this.variant(v, deals.find((d) => d.variantId === v.id))),
      options: [...options.entries()].map(([name, values]) => ({ name, values: [...values] })),
      ...extra,
    };
  }
}
