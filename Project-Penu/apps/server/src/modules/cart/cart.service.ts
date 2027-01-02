import type { CartDTO, CartItemDTO, ShippingMethod } from '@temo/shared';
import { MAX_CART_QUANTITY } from '@temo/shared';
import { BusinessRuleError, NotFoundError, assertFound } from '../../core/errors';
import type { ProductRepository } from '../catalog/product.repository';
import type { PricingService } from '../checkout/pricing.service';
import type { CartRepository } from './cart.repository';
import type { CartLineResolver } from './cartLineResolver';


export class CartService {
  constructor(
    private readonly cart: CartRepository,
    private readonly products: ProductRepository,
    private readonly lines: CartLineResolver,
    private readonly pricing: PricingService,
  ) {}

  async get(userId: number, shippingMethod: ShippingMethod = 'STANDARD', couponCode?: string | null): Promise<CartDTO> {
    const rows = await this.cart.list(userId);
    const resolved = await this.lines.resolve(rows.map((r) => ({ variantId: r.variantId, quantity: r.quantity })));
    const items: CartItemDTO[] = resolved.map((l) => {
      const row = rows.find((r) => r.variantId === l.variant.id)!;
      return {
        id: row.id, variantId: l.variant.id, productId: l.product.id, title: l.product.title, slug: l.product.slug, image: l.product.images[0] ?? '',
        variantLabel: l.label, unitPrice: l.unitPrice, compareAtPrice: l.compareAtPrice, quantity: l.quantity, selected: row.selected,
        stock: l.variant.stock, available: l.available, sellerName: l.product.sellerName, freeShipping: l.product.freeShipping,
        lineTotal: l.unitPrice * l.quantity,
      };
    });
    const priced = items.filter((i) => i.selected && i.available);
    const { breakdown } = await this.pricing.quote(userId, priced, shippingMethod, couponCode);
    return { items, summary: breakdown, itemCount: items.reduce((s, i) => s + i.quantity, 0) };
  }

  async add(userId: number, variantId: number, quantity: number): Promise<CartDTO> {
    const variant = assertFound(await this.products.findVariant(variantId), 'Product option');
    const product = await this.products.findById(variant.productId);
    if (!product || product.status !== 'ACTIVE' || !variant.isActive) throw new BusinessRuleError('This item is not available');
    const existing = (await this.cart.findByVariant(userId, variantId))?.quantity ?? 0;
    if (variant.stock < existing + quantity) {
      throw new BusinessRuleError(variant.stock === 0 ? 'This item is sold out' : `Only ${variant.stock} left in stock`, 'OUT_OF_STOCK');
    }
    await this.cart.add(userId, variantId, quantity, MAX_CART_QUANTITY);
    return await this.get(userId);
  }

  async update(userId: number, itemId: number, data: { quantity?: number; selected?: boolean }): Promise<CartDTO> {
    const item = await this.cart.find(userId, itemId);
    if (!item) throw new NotFoundError('Cart item');
    if (data.quantity !== undefined) {
      const variant = assertFound(await this.products.findVariant(item.variantId), 'Product option');
      if (data.quantity > variant.stock) throw new BusinessRuleError(`Only ${variant.stock} left in stock`, 'OUT_OF_STOCK');
    }
    await this.cart.update(userId, itemId, data);
    return await this.get(userId);
  }

  async selectAll(userId: number, selected: boolean): Promise<CartDTO> { await this.cart.setAllSelected(userId, selected); return await this.get(userId); }
  async remove(userId: number, itemIds: number[]): Promise<CartDTO> { await this.cart.remove(userId, itemIds); return await this.get(userId); }

  /** Merges a guest (localStorage) cart into the account after sign-in, respecting stock. */
  async merge(userId: number, items: { variantId: number; quantity: number }[]): Promise<CartDTO> {
    for (const item of items) {
      const variant = await this.products.findVariant(item.variantId);
      if (!variant || variant.stock <= 0) continue;
      const existing = (await this.cart.findByVariant(userId, item.variantId))?.quantity ?? 0;
      const qty = Math.min(item.quantity, Math.max(0, variant.stock - existing));
      if (qty > 0) await this.cart.add(userId, item.variantId, qty, MAX_CART_QUANTITY);
    }
    return await this.get(userId);
  }

  async count(userId: number): Promise<number> { return await this.cart.count(userId); }

  /** Prices a guest cart (kept in the browser) so visitors see live prices and stock before signing in. */
  async preview(items: { variantId: number; quantity: number }[]): Promise<CartDTO> {
    const resolved = await this.lines.resolve(items);
    const dto: CartItemDTO[] = resolved.map((l) => ({
      id: l.variant.id, variantId: l.variant.id, productId: l.product.id, title: l.product.title, slug: l.product.slug, image: l.product.images[0] ?? '',
      variantLabel: l.label, unitPrice: l.unitPrice, compareAtPrice: l.compareAtPrice, quantity: l.quantity, selected: true,
      stock: l.variant.stock, available: l.available, sellerName: l.product.sellerName, freeShipping: l.product.freeShipping, lineTotal: l.unitPrice * l.quantity,
    }));
    const { breakdown } = await this.pricing.quote(null, dto.filter((i) => i.available), 'STANDARD');
    return { items: dto, summary: breakdown, itemCount: dto.reduce((s, i) => s + i.quantity, 0) };
  }
}
