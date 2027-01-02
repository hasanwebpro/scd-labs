import type { Clock } from '../../core/clock';
import { effectivePrice, variantLabel } from '../catalog/pricing';
import type { ProductRepository, ProductWithSeller, VariantRow } from '../catalog/product.repository';
import type { FlashDealRepository, FlashDealRow } from '../promotions/flashDeal.repository';

export interface ResolvedLine {
  variant: VariantRow; product: ProductWithSeller; deal: FlashDealRow | undefined; quantity: number;
  unitPrice: number; compareAtPrice: number | null; available: boolean; label: string;
}

/** Turns (variantId, qty) pairs into priced, availability-checked lines. Shared by cart and checkout. */
export class CartLineResolver {
  constructor(private readonly products: ProductRepository, private readonly deals: FlashDealRepository, private readonly clock: Clock) {}

  async resolve(items: { variantId: number; quantity: number }[]): Promise<ResolvedLine[]> {
    const variants = await this.products.findVariantsByIds(items.map((i) => i.variantId));
    const products = await this.products.findWithSellerByIds([...new Set(variants.map((v) => v.productId))]);
    const deals = await this.deals.activeForVariants(variants.map((v) => v.id), this.clock.now().toISOString());
    return items.flatMap((item) => {
      const variant = variants.find((v) => v.id === item.variantId);
      const product = variant && products.find((p) => p.id === variant.productId);
      if (!variant || !product) return [];
      const deal = deals.find((d) => d.variantId === variant.id && d.quantityLimit - d.soldCount >= item.quantity);
      const eff = effectivePrice(variant, deal);
      const available = variant.isActive && product.status === 'ACTIVE' && product.sellerStatus === 'ACTIVE' && variant.stock >= item.quantity;
      return [{ variant, product, deal: eff.price < variant.price ? deal : undefined, quantity: item.quantity, unitPrice: eff.price, compareAtPrice: eff.compareAt, available, label: variantLabel(variant.attributes) }];
    });
  }
}
