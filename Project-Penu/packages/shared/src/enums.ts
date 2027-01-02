/** Domain enumerations shared by the API and the web client (single source of truth). */
export const ROLES = ['CUSTOMER', 'SELLER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'BANNED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const SELLER_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED'] as const;
export type SellerStatus = (typeof SELLER_STATUSES)[number];

export const PRODUCT_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE', 'BANNED'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'AWAITING_SHIPMENT',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PAID', 'COD_PENDING', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ['CARD', 'CREDIT_BALANCE', 'COD'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const SHIPMENT_STATUSES = ['PENDING', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SHIPPING_METHODS = ['STANDARD', 'EXPRESS'] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const COUPON_TYPES = ['PERCENT', 'FIXED', 'FREE_SHIPPING'] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const RETURN_STATUSES = ['REQUESTED', 'APPROVED', 'REJECTED', 'REFUNDED'] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const REFUND_DESTINATIONS = ['ORIGINAL', 'CREDIT_BALANCE'] as const;
export type RefundDestination = (typeof REFUND_DESTINATIONS)[number];

export const RETURN_REASONS = [
  'Item arrived damaged',
  'Wrong item received',
  'Item does not match description',
  'Size or fit issue',
  'Quality not as expected',
  'Changed my mind',
] as const;

export const TICKET_STATUSES = ['OPEN', 'AWAITING_CUSTOMER', 'RESOLVED', 'CLOSED'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_CATEGORIES = ['ORDER', 'SHIPPING', 'RETURN_REFUND', 'PAYMENT', 'ACCOUNT', 'OTHER'] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const SORT_OPTIONS = ['relevance', 'best_selling', 'price_asc', 'price_desc', 'newest', 'top_rated'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const NOTIFICATION_TYPES = ['ORDER', 'REFUND', 'SUPPORT', 'PRICE_DROP', 'NEW_ITEM', 'SELLER'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
