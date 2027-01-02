import { ConflictError } from '../../core/errors';
import type { ProductRepository } from '../catalog/product.repository';
import type { FlashDealRepository } from '../promotions/flashDeal.repository';

export interface StockLine { variantId: number; quantity: number; flashDealId?: number | null; title?: string }

/** Stock reservation and release with an audit trail (inventory_movements). Call inside a transaction. */
export class InventoryService {
  constructor(private readonly products: ProductRepository, private readonly deals: FlashDealRepository) {}

  async reserve(lines: StockLine[], orderId: number): Promise<void> {
    for (const l of lines) {
      if (!await this.products.adjustStock(l.variantId, -l.quantity, 'ORDER_RESERVED', orderId)) {
        throw new ConflictError(`${l.title ?? 'An item'} just sold out. Please update your cart.`, { variantId: l.variantId });
      }
      if (l.flashDealId && !await this.deals.incrementSold(l.flashDealId, l.quantity)) {
        throw new ConflictError(`The lightning deal for ${l.title ?? 'an item'} just ran out. Please update your cart.`, { variantId: l.variantId });
      }
    }
  }

  async release(lines: StockLine[], reason: 'ORDER_CANCELLED' | 'RETURN_RESTOCK', referenceId: number): Promise<void> {
    for (const l of lines) {
      await this.products.adjustStock(l.variantId, l.quantity, reason, referenceId);
      if (l.flashDealId && reason === 'ORDER_CANCELLED') await this.deals.incrementSold(l.flashDealId, -l.quantity);
    }
  }
}
