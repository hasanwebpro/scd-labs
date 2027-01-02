/**
 * Composition root: the only place that knows concrete classes. Every service receives its
 * collaborators through its constructor (Dependency Inversion), so tests and future
 * infrastructure (Postgres, Stripe, a real courier API) swap in here without touching business code.
 */
import type { AppConfig } from './config/env';
import { systemClock, type Clock } from './core/clock';
import type { Logger } from './core/logger';
import type { DB } from './db/client';
import { MySqlUnitOfWork } from './db/transaction';
import { CashOnDeliveryGateway } from './infrastructure/payments/cashOnDeliveryGateway';
import { CreditBalanceGateway } from './infrastructure/payments/creditBalanceGateway';
import { MockCardGateway } from './infrastructure/payments/mockCardGateway';
import { PaymentGatewayRegistry } from './infrastructure/payments/paymentGateway';
import { BcryptPasswordHasher } from './infrastructure/security/passwordHasher';
import { RandomTokenGenerator } from './infrastructure/security/tokens';
import { MockCarrier } from './infrastructure/shipping/carrier';
import { TieredShippingRatePolicy } from './infrastructure/shipping/shippingRates';
import { LocalImageStorage } from './infrastructure/storage/imageStorage';
import { DrizzleAddressRepository } from './modules/account/address.repository';
import { AccountService } from './modules/account/account.service';
import { AdminService } from './modules/admin/admin.service';
import { DrizzleAuditLog } from './modules/admin/audit.repository';
import { AuthService } from './modules/auth/auth.service';
import { DrizzleSessionRepository, DrizzleUserRepository } from './modules/auth/user.repository';
import { DrizzleCartRepository } from './modules/cart/cart.repository';
import { CartLineResolver } from './modules/cart/cartLineResolver';
import { CartService } from './modules/cart/cart.service';
import { DrizzleActivityRepository } from './modules/catalog/activity.repository';
import { CatalogService } from './modules/catalog/catalog.service';
import { DrizzleCategoryRepository } from './modules/catalog/category.repository';
import { ProductCardAssembler } from './modules/catalog/productCardAssembler';
import { ProductPresenter } from './modules/catalog/product.presenter';
import { DrizzleProductRepository } from './modules/catalog/product.repository';
import { PersonalizedFeedStrategy, RecommendationService, TrendingFeedStrategy } from './modules/catalog/recommendation.service';
import { CheckoutService } from './modules/checkout/checkout.service';
import { PricingService } from './modules/checkout/pricing.service';
import { InventoryService } from './modules/orders/inventory.service';
import { DrizzleOrderRepository } from './modules/orders/order.repository';
import { OrderService } from './modules/orders/order.service';
import { PaymentService } from './modules/orders/payment.service';
import { DrizzleBannerRepository } from './modules/promotions/banner.repository';
import { DrizzleCouponRepository } from './modules/promotions/coupon.repository';
import { CouponRuleRegistry, FixedAmountRule, FreeShippingRule, PercentOffRule } from './modules/promotions/couponRules';
import { CouponService } from './modules/promotions/coupon.service';
import { DrizzleFlashDealRepository } from './modules/promotions/flashDeal.repository';
import { PromotionService } from './modules/promotions/promotion.service';
import { SqlReportingRepository } from './modules/reporting/reporting.repository';
import { DrizzleReturnRepository } from './modules/returns/return.repository';
import { ReturnService } from './modules/returns/return.service';
import { DrizzleReviewRepository } from './modules/reviews/review.repository';
import { ReviewService } from './modules/reviews/review.service';
import { DrizzleSellerRepository } from './modules/sellers/seller.repository';
import { SellerOrderService } from './modules/sellers/sellerOrder.service';
import { SellerProductService } from './modules/sellers/sellerProduct.service';
import { SellerService } from './modules/sellers/seller.service';
import { FulfillmentService } from './modules/shipping/fulfillment.service';
import { SupportService } from './modules/support/support.service';
import { DrizzleTicketRepository } from './modules/support/ticket.repository';
import { DrizzleWishlistRepository } from './modules/wishlist/wishlist.repository';
import { WishlistService } from './modules/wishlist/wishlist.service';
import { OutboxMailer, type Mailer } from './infrastructure/mail/mailer';
import { DrizzlePasswordResetRepository } from './modules/auth/passwordReset.repository';
import { PasswordResetService } from './modules/auth/passwordReset.service';
import { DrizzleFollowRepository } from './modules/follows/follow.repository';
import { FollowService } from './modules/follows/follow.service';
import { DrizzleImportRepository } from './modules/imports/import.repository';
import { ImportService } from './modules/imports/import.service';
import { createSources } from './modules/imports/sources';
import { HttpImageFetcher, HttpStoreClient, type ImageFetcher, type StoreClient } from './modules/imports/storeClient';
import { DrizzleNotificationRepository } from './modules/notifications/notification.repository';
import { NotificationService } from './modules/notifications/notification.service';
import path from 'node:path';

/** Pieces that tests replace: time, password cost, and everything that talks to the outside world. */
export interface ContainerOptions { clock?: Clock; bcryptRounds?: number; mailer?: Mailer; storeClient?: StoreClient; imageFetcher?: ImageFetcher }

export function createContainer(db: DB, config: AppConfig, logger: Logger, opts: ContainerOptions = {}) {
  const clock = opts.clock ?? systemClock;
  const uow = new MySqlUnitOfWork(db);

  // Repositories (persistence adapters)
  const users = new DrizzleUserRepository(db);
  const sessions = new DrizzleSessionRepository(db);
  const sellersRepo = new DrizzleSellerRepository(db);
  const addresses = new DrizzleAddressRepository(db);
  const categories = new DrizzleCategoryRepository(db);
  const products = new DrizzleProductRepository(db);
  const deals = new DrizzleFlashDealRepository(db);
  const activity = new DrizzleActivityRepository(db);
  const wishlistRepo = new DrizzleWishlistRepository(db);
  const cartRepo = new DrizzleCartRepository(db);
  const couponsRepo = new DrizzleCouponRepository(db);
  const bannersRepo = new DrizzleBannerRepository(db);
  const ordersRepo = new DrizzleOrderRepository(db);
  const reviewsRepo = new DrizzleReviewRepository(db);
  const returnsRepo = new DrizzleReturnRepository(db);
  const ticketsRepo = new DrizzleTicketRepository(db);
  const reporting = new SqlReportingRepository(db);
  const audit = new DrizzleAuditLog(db);
  const importsRepo = new DrizzleImportRepository(db);

  // External integrations (demo adapters behind ports)
  const gateways = new PaymentGatewayRegistry([new MockCardGateway(clock), new CreditBalanceGateway(users), new CashOnDeliveryGateway()]);
  const carrier = new MockCarrier();
  const shippingRates = new TieredShippingRatePolicy({
    standardFee: config.STANDARD_SHIPPING_FEE, standardFreeAt: config.STANDARD_FREE_THRESHOLD,
    expressFee: config.EXPRESS_SHIPPING_FEE, expressFreeAt: config.EXPRESS_FREE_THRESHOLD,
  });
  const mailer = opts.mailer ?? new OutboxMailer(path.resolve(config.rootDir, 'outbox'), logger);
  const hasher = new BcryptPasswordHasher(opts.bcryptRounds ?? 10);
  const tokens = new RandomTokenGenerator();
  const imageStorage = new LocalImageStorage(path.resolve(config.rootDir, config.UPLOAD_DIR));

  // Domain & application services
  const notifications = new NotificationService(new DrizzleNotificationRepository(db), sellersRepo, clock);
  const follows = new FollowService(new DrizzleFollowRepository(db), sellersRepo, uow);
  const coupons = new CouponService(couponsRepo, new CouponRuleRegistry([new PercentOffRule(), new FixedAmountRule(), new FreeShippingRule()]), ordersRepo, clock);
  const auth = new AuthService(users, sessions, sellersRepo, hasher, tokens, clock, config.SESSION_TTL_DAYS, [coupons]);
  const passwordResets = new PasswordResetService(users, sessions, new DrizzlePasswordResetRepository(db), hasher, tokens, mailer, clock, uow, config.PUBLIC_URL ?? config.CLIENT_ORIGIN.split(',')[0]);
  const account = new AccountService(users, addresses, auth, uow);
  const presenter = new ProductPresenter(() => clock.now());
  const assembler = new ProductCardAssembler(products, deals, presenter, clock);
  const catalog = new CatalogService(products, categories, sellersRepo, deals, wishlistRepo, activity, assembler, presenter, clock, importsRepo);
  const recommendations = new RecommendationService(
    [new PersonalizedFeedStrategy(products, activity, clock), new TrendingFeedStrategy(products, clock)], products, assembler, clock);
  const wishlist = new WishlistService(wishlistRepo, products, assembler);
  const pricing = new PricingService(shippingRates, coupons, clock, config.TAX_RATE_BPS);
  const lineResolver = new CartLineResolver(products, deals, clock);
  const cart = new CartService(cartRepo, products, lineResolver, pricing);
  const inventory = new InventoryService(products, deals);
  const fulfillment = new FulfillmentService(ordersRepo, products, carrier, clock, uow, notifications);
  const payments = new PaymentService(ordersRepo, gateways, fulfillment, uow);
  const orders = new OrderService(ordersRepo, products, sellersRepo, reviewsRepo, couponsRepo, inventory, payments, clock, uow, config.RETURN_WINDOW_DAYS, notifications);
  const checkout = new CheckoutService(cartRepo, lineResolver, pricing, addresses, ordersRepo, couponsRepo, inventory, payments, clock, uow, users);
  const reviews = new ReviewService(reviewsRepo, ordersRepo, products, sellersRepo, uow);
  const returns = new ReturnService(returnsRepo, ordersRepo, payments, inventory, clock, uow, config.RETURN_WINDOW_DAYS, notifications);
  const support = new SupportService(ticketsRepo, ordersRepo, uow, notifications);
  const promotions = new PromotionService(bannersRepo, deals, products, assembler, catalog, coupons, clock);
  const sellers = new SellerService(sellersRepo, products, ordersRepo, returnsRepo, reporting, async (id) => await ordersRepo.countPendingShipments(id), follows);
  const sellerProducts = new SellerProductService(products, categories, catalog, assembler, clock, uow, notifications);
  const imports = new ImportService(createSources(opts.storeClient ?? new HttpStoreClient()), importsRepo, products, sellerProducts, assembler, sellersRepo,
    opts.imageFetcher ?? new HttpImageFetcher(), imageStorage, audit, clock, uow, { pkrPerUsd: config.PKR_PER_USD, live: config.IMPORT_LIVE });
  const sellerOrders = new SellerOrderService(ordersRepo, orders);
  const admin = new AdminService(users, sessions, sellersRepo, products, categories, ordersRepo, returnsRepo, ticketsRepo, reporting, auth, audit, uow);

  return {
    config, logger, clock, db, imageStorage,
    auth, account, catalog, recommendations, wishlist, cart, checkout, orders, payments, fulfillment, reviews, returns, support,
    promotions, coupons, sellers, sellerProducts, sellerOrders, admin,
    passwordResets, notifications, follows, imports,
  };
}
export type Container = ReturnType<typeof createContainer>;
