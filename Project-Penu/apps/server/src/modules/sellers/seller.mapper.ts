import type { SellerDTO } from '@temo/shared';
import type { SellerRow, SellerWithStats } from './seller.repository';

export const toSellerDTO = (s: SellerRow | SellerWithStats): SellerDTO => ({
  id: s.id, userId: s.userId, storeName: s.storeName, slug: s.slug, description: s.description, status: s.status,
  rating: s.rating, followers: s.followers, createdAt: s.createdAt,
  ...('productCount' in s ? { productCount: s.productCount, totalSold: s.totalSold } : {}),
});
