import { slugify, type SellerDTO, type SellerStatsDTO } from '@temo/shared';
import { BusinessRuleError, ConflictError, NotFoundError, assertFound } from '../../core/errors';
import type { ProductRepository } from '../catalog/product.repository';
import type { OrderRepository } from '../orders/order.repository';
import type { ReportingRepository } from '../reporting/reporting.repository';
import type { ReturnRepository } from '../returns/return.repository';
import { toSellerDTO } from './seller.mapper';
import type { FollowService } from '../follows/follow.service';
import type { SellerRepository } from './seller.repository';

export class SellerService {
  constructor(
    private readonly sellers: SellerRepository,
    private readonly products: ProductRepository,
    private readonly orders: OrderRepository,
    private readonly returns: ReturnRepository,
    private readonly reporting: ReportingRepository,
    private readonly shipmentCounter: (sellerId: number) => Promise<number>,
    private readonly follows: FollowService,
  ) {}

  async apply(userId: number, input: { storeName: string; description: string }): Promise<SellerDTO> {
    const existing = await this.sellers.findByUserId(userId);
    if (existing && existing.status !== 'REJECTED') throw new ConflictError('You already have a seller account');
    let slug = slugify(input.storeName) || `store-${userId}`;
    if (await this.sellers.slugExists(slug) && (await this.sellers.findBySlug(slug))?.userId !== userId) slug = `${slug}-${userId}`;
    if (existing) {
      await this.sellers.update(existing.id, { storeName: input.storeName, description: input.description, status: 'PENDING' });
      return toSellerDTO((await this.sellers.findById(existing.id))!);
    }
    return toSellerDTO(await this.sellers.create({ userId, storeName: input.storeName, slug, description: input.description, status: 'PENDING' }));
  }

  async mine(userId: number): Promise<SellerDTO | null> { const s = await this.sellers.findByUserId(userId); return s ? toSellerDTO(s) : null; }

  async updateStore(sellerId: number, input: { storeName: string; description: string }): Promise<SellerDTO> {
    assertFound(await this.sellers.findById(sellerId), 'Store');
    await this.sellers.update(sellerId, input);
    return toSellerDTO((await this.sellers.findById(sellerId))!);
  }

  async publicStore(slug: string, viewerId: number | null): Promise<SellerDTO> {
    const s = await this.sellers.findBySlug(slug);
    if (!s || s.status !== 'ACTIVE') throw new NotFoundError('Store');
    const { items } = await this.sellers.list({ q: s.storeName }, { page: 1, pageSize: 50 });
    return { ...toSellerDTO(items.find((x) => x.id === s.id) ?? s), following: await this.follows.isFollowing(viewerId, s.id) };
  }

  async stats(sellerId: number): Promise<SellerStatsDTO> {
    const totals = await this.reporting.totals(sellerId);
    const ids = await this.products.idsBySeller(sellerId);
    const active = (await this.products.findWithSellerByIds(ids)).filter((p) => p.status === 'ACTIVE').length;
    return {
      revenue: totals.revenue, orders: totals.orders, unitsSold: totals.units, activeProducts: active,
      lowStock: await this.products.lowStockCount(sellerId, 10), pendingShipments: await this.shipmentCounter(sellerId),
      pendingReturns: await this.returns.countByStatus('REQUESTED', sellerId),
      salesByDay: await this.reporting.salesByDay(14, sellerId), topProducts: await this.reporting.topProducts(5, sellerId),
    };
  }

  async assertCanSell(sellerId: number): Promise<void> {
    const s = await this.sellers.findById(sellerId);
    if (!s || s.status !== 'ACTIVE') throw new BusinessRuleError('Your store is not active');
  }
}
