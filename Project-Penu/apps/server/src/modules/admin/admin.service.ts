import { slugify, type AdminStatsDTO, type CategoryDTO, type Paginated, type ProductStatus, type Role, type SellerDTO, type SellerStatus, type UserDTO, type UserStatus } from '@temo/shared';
import { BusinessRuleError, NotFoundError, assertFound } from '../../core/errors';
import { paginate, type PageRequest } from '../../core/pagination';
import type { UnitOfWork } from '../../db/transaction';
import type { AuthService } from '../auth/auth.service';
import type { SessionRepository, UserRepository } from '../auth/user.repository';
import { toCategoryDTO } from '../catalog/catalog.service';
import type { CategoryRepository } from '../catalog/category.repository';
import type { ProductRepository } from '../catalog/product.repository';
import type { OrderRepository } from '../orders/order.repository';
import type { ReportingRepository } from '../reporting/reporting.repository';
import type { ReturnRepository } from '../returns/return.repository';
import { toSellerDTO } from '../sellers/seller.mapper';
import type { SellerRepository } from '../sellers/seller.repository';
import type { TicketRepository } from '../support/ticket.repository';
import type { AuditLog } from './audit.repository';
import { inSequence } from '../../db/sql';

/** Platform operations: moderation of users, sellers and listings, plus the KPI dashboard. Every change is audited. */
export class AdminService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly sellers: SellerRepository,
    private readonly products: ProductRepository,
    private readonly categories: CategoryRepository,
    private readonly orders: OrderRepository,
    private readonly returns: ReturnRepository,
    private readonly tickets: TicketRepository,
    private readonly reporting: ReportingRepository,
    private readonly auth: AuthService,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  async stats(): Promise<AdminStatsDTO> {
    const t = await this.reporting.totals();
    return {
      gmv: t.revenue, orders: t.orders, users: await this.users.count(), sellers: await this.sellers.countByStatus('ACTIVE'),
      products: await this.products.countByStatus('ACTIVE'), pendingSellers: await this.sellers.countByStatus('PENDING'), openTickets: await this.tickets.countOpen(),
      pendingReturns: await this.returns.countByStatus('REQUESTED'), salesByDay: await this.reporting.salesByDay(14), ordersByStatus: await this.orders.countByStatus(),
      topProducts: await this.reporting.topProducts(5),
    };
  }

  async listUsers(filter: { q?: string; role?: Role; status?: UserStatus }, page: PageRequest): Promise<Paginated<UserDTO>> {
    const { items, total } = await this.users.list(filter, page);
    return paginate(await inSequence(items, async (u) => await this.auth.toDTO(u)), total, page);
  }

  async updateUser(actorId: number, userId: number, data: { role?: Role; status?: UserStatus }): Promise<UserDTO> {
    if (actorId === userId) throw new BusinessRuleError('You cannot change your own role or status');
    const user = assertFound(await this.users.findById(userId), 'User');
    await this.uow.run(async () => {
      await this.users.update(userId, data);
      if (data.status === 'BANNED') await this.sessions.deleteForUser(userId); // force sign-out everywhere
      await this.audit.record(actorId, data.status ? `USER_${data.status}` : 'USER_ROLE_CHANGED', 'user', userId, { from: { role: user.role, status: user.status }, to: data });
    });
    return await this.auth.me(userId);
  }

  async listSellers(filter: { q?: string; status?: SellerStatus }, page: PageRequest): Promise<Paginated<SellerDTO & { ownerEmail?: string }>> {
    const { items, total } = await this.sellers.list(filter, page);
    return paginate(items.map((s) => ({ ...toSellerDTO(s), ownerEmail: s.ownerEmail })), total, page);
  }

  /** Approving a store grants the SELLER role; suspending hides its listings from the storefront. */
  async updateSellerStatus(actorId: number, sellerId: number, status: SellerStatus): Promise<SellerDTO> {
    const seller = assertFound(await this.sellers.findById(sellerId), 'Seller');
    await this.uow.run(async () => {
      await this.sellers.update(sellerId, { status });
      const owner = (await this.users.findById(seller.userId))!;
      if (status === 'ACTIVE' && owner.role === 'CUSTOMER') await this.users.update(owner.id, { role: 'SELLER' });
      if (status !== 'ACTIVE' && owner.role === 'SELLER') await this.users.update(owner.id, { role: 'CUSTOMER' });
      await this.audit.record(actorId, `SELLER_${status}`, 'seller', sellerId, { from: seller.status });
    });
    return toSellerDTO((await this.sellers.findById(sellerId))!);
  }

  async setProductStatus(actorId: number, productId: number, status: ProductStatus): Promise<void> {
    const p = assertFound(await this.products.findById(productId), 'Product');
    await this.products.update(productId, { status });
    await this.audit.record(actorId, `PRODUCT_${status}`, 'product', productId, { from: p.status });
  }

  async createCategory(actorId: number, input: { name: string; icon: string; parentId?: number | null }): Promise<CategoryDTO> {
    const slug = slugify(input.name);
    if (await this.categories.findBySlug(slug)) throw new BusinessRuleError('A category with this name exists');
    if (input.parentId && !await this.categories.findById(input.parentId)) throw new NotFoundError('Parent category');
    const c = await this.categories.create({ name: input.name, slug, icon: input.icon, parentId: input.parentId ?? null });
    await this.audit.record(actorId, 'CATEGORY_CREATED', 'category', c.id, input);
    return toCategoryDTO(c);
  }

  async updateCategory(actorId: number, id: number, input: { name: string; icon: string; parentId?: number | null }): Promise<CategoryDTO> {
    assertFound(await this.categories.findById(id), 'Category');
    if (input.parentId === id) throw new BusinessRuleError('A category cannot be its own parent');
    await this.categories.update(id, { name: input.name, icon: input.icon, parentId: input.parentId ?? null });
    await this.audit.record(actorId, 'CATEGORY_UPDATED', 'category', id, input);
    return toCategoryDTO((await this.categories.findById(id))!);
  }

  async auditLog(page: PageRequest) { const { items, total } = await this.audit.list(page); return paginate(items, total, page); }
  async record(actorId: number, action: string, entity: string, entityId: number | null, details?: unknown) { await this.audit.record(actorId, action, entity, entityId, details); }
}
