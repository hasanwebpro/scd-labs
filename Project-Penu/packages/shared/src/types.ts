/** API response contracts (DTOs). The server maps persistence rows onto these shapes. */
import type {
  CouponType, OrderStatus, PaymentMethod, PaymentStatus, ProductStatus, RefundDestination, ReturnStatus, Role,
  NotificationType, SellerStatus, ShipmentStatus, ShippingMethod, TicketCategory, TicketStatus, UserStatus,
} from './enums';

export interface ApiErrorBody { error: { code: string; message: string; details?: unknown } }
export interface Paginated<T> { items: T[]; total: number; page: number; pageSize: number; totalPages: number }

export interface UserDTO {
  id: number; name: string; email: string; phone: string | null; role: Role; status: UserStatus;
  creditBalance: number; createdAt: string; seller?: SellerDTO | null;
}
export interface SellerDTO {
  id: number; userId: number; storeName: string; slug: string; description: string; status: SellerStatus;
  rating: number; followers: number; createdAt: string; productCount?: number; totalSold?: number;
  following?: boolean;
}
export interface CategoryDTO { id: number; name: string; slug: string; icon: string; parentId: number | null; children?: CategoryDTO[] }

export interface VariantDTO {
  id: number; sku: string; attributes: Record<string, string>; price: number; compareAtPrice: number | null;
  stock: number; effectivePrice: number; flashDeal: FlashDealDTO | null;
}
export interface ProductCardDTO {
  id: number; title: string; slug: string; image: string; price: number; compareAtPrice: number | null;
  discountPercent: number; rating: number; reviewCount: number; soldCount: number; freeShipping: boolean;
  stock: number; defaultVariantId: number; variantCount: number; flashDeal: FlashDealDTO | null; sellerName: string;
  status?: ProductStatus;
}
export interface ProductDetailDTO extends ProductCardDTO {
  description: string; images: string[]; tags: string[]; category: CategoryDTO; variants: VariantDTO[];
  seller: SellerDTO; options: { name: string; values: string[] }[]; ratingBreakdown: Record<number, number>;
  inWishlist: boolean; createdAt: string;
  /** Set when the listing was imported from another store. */
  source: { name: string; url: string; isSample: boolean } | null;
}
export interface FlashDealDTO {
  id: number; variantId: number; productId: number; dealPrice: number; startsAt: string; endsAt: string;
  quantityLimit: number; soldCount: number; isActive: boolean;
}
export interface ReviewDTO {
  id: number; productId: number; rating: number; body: string; userName: string; variantLabel: string | null;
  verified: boolean; helpfulCount: number; createdAt: string;
}
export interface CartItemDTO {
  id: number; variantId: number; productId: number; title: string; slug: string; image: string;
  variantLabel: string; unitPrice: number; compareAtPrice: number | null; quantity: number; selected: boolean;
  stock: number; available: boolean; sellerName: string; freeShipping: boolean; lineTotal: number;
}
export interface PriceBreakdownDTO {
  itemsSubtotal: number; itemsOriginal: number; productSavings: number; couponDiscount: number;
  shippingFee: number; shippingDiscount: number; tax: number; total: number; couponCode: string | null;
  couponMessage: string | null; freeShippingThreshold: number; amountToFreeShipping: number;
  shippingMethod: ShippingMethod; estimatedDelivery: { from: string; to: string };
}
export interface CartDTO { items: CartItemDTO[]; summary: PriceBreakdownDTO; itemCount: number }
export interface AddressDTO {
  id: number; fullName: string; phone: string; line1: string; line2: string | null; city: string; state: string;
  postalCode: string; country: string; isDefault: boolean;
}
export interface CouponDTO {
  id: number; code: string; description: string; type: CouponType; value: number; minSpend: number;
  maxDiscount: number | null; startsAt: string | null; endsAt: string | null; usageLimit: number | null;
  usedCount: number; perUserLimit: number; newUsersOnly: boolean; isActive: boolean; isPublic: boolean;
  claimed?: boolean; usable?: boolean;
}
export interface OrderItemDTO {
  id: number; productId: number; variantId: number; sellerId: number; title: string; image: string; slug: string;
  variantLabel: string; unitPrice: number; quantity: number; lineTotal: number; returnedQuantity: number;
  reviewed: boolean;
}
export interface ShipmentEventDTO { id: number; status: ShipmentStatus; description: string; location: string; createdAt: string }
export interface ShipmentDTO {
  id: number; orderId: number; sellerId: number; sellerName: string; carrier: string | null;
  trackingNumber: string | null; status: ShipmentStatus; shippedAt: string | null; deliveredAt: string | null;
  events: ShipmentEventDTO[]; itemIds: number[];
}
export interface PaymentDTO {
  id: number; method: PaymentMethod; status: string; amount: number; provider: string; reference: string;
  cardLast4: string | null; cardBrand: string | null; message: string | null; createdAt: string;
}
export interface OrderDTO {
  id: number; orderNumber: string; userId: number; customerName?: string; status: OrderStatus;
  paymentStatus: PaymentStatus; paymentMethod: PaymentMethod; shippingMethod: ShippingMethod;
  items: OrderItemDTO[]; shipments: ShipmentDTO[]; payments: PaymentDTO[]; address: Omit<AddressDTO, 'id' | 'isDefault'>;
  itemsSubtotal: number; productSavings: number; couponDiscount: number; couponCode: string | null;
  shippingFee: number; tax: number; total: number; refundedAmount: number; createdAt: string;
  paidAt: string | null; deliveredAt: string | null; cancelledAt: string | null; canCancel: boolean;
  canReturn: boolean; returnDeadline: string | null;
}
export interface ReturnDTO {
  id: number; orderId: number; orderNumber: string; userId: number; customerName?: string; status: ReturnStatus;
  reason: string; details: string | null; refundDestination: RefundDestination; refundAmount: number;
  decisionNote: string | null; createdAt: string; resolvedAt: string | null;
  items: { orderItemId: number; title: string; image: string; quantity: number; unitPrice: number; sellerId: number }[];
}
export interface TicketMessageDTO { id: number; authorName: string; isStaff: boolean; body: string; createdAt: string }
export interface TicketDTO {
  id: number; userId: number; customerName?: string; subject: string; category: TicketCategory; status: TicketStatus;
  orderId: number | null; orderNumber: string | null; createdAt: string; updatedAt: string; messages?: TicketMessageDTO[];
  lastMessage?: string;
}
export interface BannerDTO {
  id: number; title: string; subtitle: string | null; ctaLabel: string; link: string; background: string;
  emoji: string | null; position: number; isActive: boolean;
}
export interface SearchSuggestionDTO { type: 'query' | 'product' | 'category'; label: string; href: string }
export interface HomeDTO {
  banners: BannerDTO[]; categories: CategoryDTO[]; flashDeals: { endsAt: string | null; items: ProductCardDTO[] };
  coupons: CouponDTO[];
}
export interface SellerStatsDTO {
  revenue: number; orders: number; unitsSold: number; activeProducts: number; lowStock: number; pendingShipments: number;
  pendingReturns: number; salesByDay: { date: string; revenue: number; orders: number }[];
  topProducts: { productId: number; title: string; units: number; revenue: number }[];
}
export interface AdminStatsDTO {
  gmv: number; orders: number; users: number; sellers: number; products: number; pendingSellers: number;
  openTickets: number; pendingReturns: number; salesByDay: { date: string; revenue: number; orders: number }[];
  ordersByStatus: Record<string, number>; topProducts: { productId: number; title: string; units: number; revenue: number }[];
}
export interface AuditLogDTO { id: number; actorName: string; action: string; entity: string; entityId: number | null; details: string | null; createdAt: string }
export interface SellerShipmentDTO {
  shipment: ShipmentDTO; orderId: number; orderNumber: string; orderStatus: OrderStatus; paymentStatus: PaymentStatus;
  createdAt: string; shipTo: { fullName: string; city: string; country: string }; items: OrderItemDTO[]; subtotal: number;
}

export interface NotificationDTO { id: number; type: NotificationType; title: string; body: string; link: string | null; read: boolean; createdAt: string }
export interface ImportStoreDTO { key: string; name: string; website: string; canSearch: boolean }
export interface ExternalProductDTO {
  source: string; sourceName: string; externalId: string; title: string; url: string; images: string[]; pricePkr: number; originalPricePkr: number | null;
  rating: number | null; reviewCount: number | null; sellerName: string | null; description: string; inStock: boolean; isSample: boolean;
  importedProductId: number | null;
}
/** `sample` means the store could not be read and built-in demo items are shown instead; `notice` says why. */
export interface ImportSearchDTO { mode: 'live' | 'sample'; notice: string | null; items: ExternalProductDTO[]; page: number; hasMore: boolean; pkrPerUsd: number }
export interface ImportResultDTO { created: { productId: number; slug: string; title: string }[]; skipped: { title: string; reason: string }[] }
export interface ImportedProductDTO {
  productId: number; slug: string; title: string; image: string; sourceName: string; sourceUrl: string; pricePkr: number; markupPercent: number;
  price: number; stock: number; soldCount: number; isSample: boolean; lastCheckedAt: string;
}
