import type { BannerDTO, FlashDealDTO, HomeDTO } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { BusinessRuleError, NotFoundError, assertFound } from '../../core/errors';
import type { CatalogService } from '../catalog/catalog.service';
import { toFlashDealDTO } from '../catalog/pricing';
import type { ProductCardAssembler } from '../catalog/productCardAssembler';
import type { ProductRepository } from '../catalog/product.repository';
import type { BannerRepository, BannerRow, BannerWrite } from './banner.repository';
import type { CouponService } from './coupon.service';
import type { FlashDealRepository } from './flashDeal.repository';

export const toBannerDTO = (b: BannerRow): BannerDTO => ({
  id: b.id, title: b.title, subtitle: b.subtitle, ctaLabel: b.ctaLabel, link: b.link, background: b.background, emoji: b.emoji,
  position: b.position, isActive: b.isActive,
});

type DealInput = { variantId: number; dealPrice: number; startsAt: string; endsAt: string; quantityLimit: number };

/** Homepage composition plus banner and lightning-deal management. */
export class PromotionService {
  constructor(
    private readonly banners: BannerRepository,
    private readonly deals: FlashDealRepository,
    private readonly products: ProductRepository,
    private readonly assembler: ProductCardAssembler,
    private readonly catalog: CatalogService,
    private readonly coupons: CouponService,
    private readonly clock: Clock,
  ) {}

  async home(userId: number | null): Promise<HomeDTO> {
    const active = await this.deals.listActive(this.clock.now().toISOString(), 40);
    const productIds = [...new Set(active.map((d) => d.productId))];
    const cards = (await this.assembler.cards(productIds)).filter((c) => c.flashDeal && c.status === 'ACTIVE').slice(0, 16);
    const endsAt = active.length ? active.map((d) => d.endsAt).sort()[0] : null;
    return {
      banners: (await this.banners.list(true)).map(toBannerDTO),
      categories: await this.catalog.categoryTree(),
      flashDeals: { endsAt, items: cards },
      coupons: (await this.coupons.available(userId)).slice(0, 6),
    };
  }

  async lightningDeals() {
    const active = await this.deals.listActive(this.clock.now().toISOString(), 200);
    const cards = (await this.assembler.cards([...new Set(active.map((d) => d.productId))])).filter((c) => c.flashDeal && c.status === 'ACTIVE');
    return { endsAt: active.length ? active.map((d) => d.endsAt).sort()[0] : null, items: cards };
  }

  // ---- banners (admin) ----
  async listBanners(): Promise<BannerDTO[]> { return (await this.banners.list(false)).map(toBannerDTO); }
  async createBanner(data: BannerWrite): Promise<BannerDTO> { return toBannerDTO(await this.banners.create(data)); }
  async updateBanner(id: number, data: BannerWrite): Promise<BannerDTO> {
    assertFound(await this.banners.findById(id), 'Banner');
    await this.banners.update(id, data);
    return toBannerDTO((await this.banners.findById(id))!);
  }
  async deleteBanner(id: number): Promise<void> { assertFound(await this.banners.findById(id), 'Banner'); await this.banners.delete(id); }

  // ---- flash deals (admin) ----
  async listDeals(): Promise<(FlashDealDTO & { productTitle: string })[]> {
    const now = this.clock.now();
    const deals = await this.deals.listAll();
    const titles = new Map((await this.products.findWithSellerByIds([...new Set(deals.map((d) => d.productId))])).map((p) => [p.id, p.title]));
    return deals.map((d) => ({ ...toFlashDealDTO(d, now), productTitle: titles.get(d.productId) ?? '' }));
  }
  async createDeal(data: DealInput): Promise<FlashDealDTO> {
    await this.validateDeal(data);
    return toFlashDealDTO((await this.deals.findById(await this.deals.create(data)))!, this.clock.now());
  }
  async updateDeal(id: number, data: DealInput): Promise<FlashDealDTO> {
    assertFound(await this.deals.findById(id), 'Flash deal');
    await this.validateDeal(data);
    await this.deals.update(id, data);
    return toFlashDealDTO((await this.deals.findById(id))!, this.clock.now());
  }
  async deleteDeal(id: number): Promise<void> { assertFound(await this.deals.findById(id), 'Flash deal'); await this.deals.delete(id); }

  private async validateDeal(d: DealInput) {
    const v = await this.products.findVariant(d.variantId);
    if (!v) throw new NotFoundError('Variant');
    if (d.dealPrice >= v.price) throw new BusinessRuleError('Deal price must be lower than the regular price');
  }
}
