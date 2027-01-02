import type { ProductCardDTO } from '@temo/shared';
import { assertFound } from '../../core/errors';
import type { ProductCardAssembler } from '../catalog/productCardAssembler';
import type { ProductRepository } from '../catalog/product.repository';
import type { WishlistRepository } from './wishlist.repository';

export class WishlistService {
  constructor(private readonly wishlist: WishlistRepository, private readonly products: ProductRepository, private readonly assembler: ProductCardAssembler) {}
  async list(userId: number): Promise<ProductCardDTO[]> { return await this.assembler.cards(await this.wishlist.productIds(userId)); }
  async ids(userId: number): Promise<number[]> { return await this.wishlist.productIds(userId); }
  async add(userId: number, productId: number): Promise<void> {
    assertFound(await this.products.findById(productId), 'Product');
    await this.wishlist.add(userId, productId);
  }
  async remove(userId: number, productId: number): Promise<void> { await this.wishlist.remove(userId, productId); }
}
