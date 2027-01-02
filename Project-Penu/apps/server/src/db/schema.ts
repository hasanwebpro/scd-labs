/**
 * Relational schema for MySQL 8, the database Temu uses, via Drizzle ORM.
 * Money is stored as integer cents. Timestamps are DATETIME(3) in UTC and ISO-8601 strings in code.
 * Constraints (foreign keys, unique keys, CHECK) protect the data even if the code is wrong.
 */
import { sql } from 'drizzle-orm';
import { boolean, check, customType, double, index, int, json, mysqlEnum, mysqlTable, primaryKey, text, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';

export const toSqlDate = (iso: string) => iso.replace('T', ' ').replace('Z', '');
const fromSqlDate = (value: string) => `${value.replace(' ', 'T')}Z`;
const dateTime = customType<{ data: string; driverData: string }>({
  dataType: () => 'datetime(3)',
  toDriver: toSqlDate,
  fromDriver: fromSqlDate,
});

const id = () => int('id').autoincrement().primaryKey();
const flag = (name: string) => boolean(name).notNull();
const now = () => sql`(CURRENT_TIMESTAMP(3))`;
const createdAt = () => dateTime('created_at').notNull().default(now());

export const users = mysqlTable('users', {
  id: id(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  phone: varchar('phone', { length: 40 }),
  passwordHash: varchar('password_hash', { length: 100 }).notNull(),
  role: mysqlEnum('role', ['CUSTOMER', 'SELLER', 'ADMIN']).notNull().default('CUSTOMER'),
  status: mysqlEnum('status', ['ACTIVE', 'BANNED']).notNull().default('ACTIVE'),
  creditBalance: int('credit_balance').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('users_email_uq').on(t.email), check('users_credit_chk', sql`${t.creditBalance} >= 0`)]);

export const sessions = mysqlTable('sessions', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  userAgent: varchar('user_agent', { length: 200 }),
  expiresAt: dateTime('expires_at').notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('sessions_token_uq').on(t.tokenHash), index('sessions_user_idx').on(t.userId)]);

export const addresses = mysqlTable('addresses', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  fullName: varchar('full_name', { length: 80 }).notNull(),
  phone: varchar('phone', { length: 40 }).notNull(),
  line1: varchar('line1', { length: 120 }).notNull(),
  line2: varchar('line2', { length: 120 }),
  city: varchar('city', { length: 80 }).notNull(),
  state: varchar('state', { length: 80 }).notNull(),
  postalCode: varchar('postal_code', { length: 12 }).notNull(),
  country: varchar('country', { length: 60 }).notNull(),
  isDefault: flag('is_default').default(false),
  createdAt: createdAt(),
}, (t) => [index('addresses_user_idx').on(t.userId)]);

export const sellers = mysqlTable('sellers', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  storeName: varchar('store_name', { length: 80 }).notNull(),
  slug: varchar('slug', { length: 120 }).notNull(),
  description: varchar('description', { length: 600 }).notNull(),
  status: mysqlEnum('status', ['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED']).notNull().default('PENDING'),
  rating: double('rating').notNull().default(0),
  followers: int('followers').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('sellers_user_uq').on(t.userId), uniqueIndex('sellers_slug_uq').on(t.slug)]);

export const categories = mysqlTable('categories', {
  id: id(),
  name: varchar('name', { length: 60 }).notNull(),
  slug: varchar('slug', { length: 80 }).notNull(),
  icon: varchar('icon', { length: 16 }).notNull().default('shopping-bag'),
  parentId: int('parent_id'),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('categories_slug_uq').on(t.slug), index('categories_parent_idx').on(t.parentId)]);

export const products = mysqlTable('products', {
  id: id(),
  sellerId: int('seller_id').notNull().references(() => sellers.id, { onDelete: 'cascade' }),
  categoryId: int('category_id').notNull().references(() => categories.id),
  title: varchar('title', { length: 200 }).notNull(),
  slug: varchar('slug', { length: 220 }).notNull(),
  description: text('description').notNull(),
  images: json('images').$type<string[]>().notNull(),
  tags: json('tags').$type<string[]>().notNull().default(sql`(JSON_ARRAY())`),
  /** Text copy of the tags, kept by MySQL, so they can be searched with a FULLTEXT index. */
  searchTags: varchar('search_tags', { length: 700 }).generatedAlwaysAs(sql`(CAST(\`tags\` AS CHAR(700)))`, { mode: 'stored' }),
  freeShipping: flag('free_shipping').default(true),
  status: mysqlEnum('status', ['DRAFT', 'ACTIVE', 'INACTIVE', 'BANNED']).notNull().default('ACTIVE'),
  rating: double('rating').notNull().default(0),
  reviewCount: int('review_count').notNull().default(0),
  soldCount: int('sold_count').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: dateTime('updated_at').notNull().default(now()),
}, (t) => [
  uniqueIndex('products_slug_uq').on(t.slug),
  index('products_seller_idx').on(t.sellerId),
  index('products_category_idx').on(t.categoryId),
  index('products_status_idx').on(t.status),
]);

export const productVariants = mysqlTable('product_variants', {
  id: id(),
  productId: int('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  sku: varchar('sku', { length: 60 }).notNull(),
  attributes: json('attributes').$type<Record<string, string>>().notNull().default(sql`(JSON_OBJECT())`),
  price: int('price').notNull(),
  compareAtPrice: int('compare_at_price'),
  stock: int('stock').notNull().default(0),
  isActive: flag('is_active').default(true),
}, (t) => [uniqueIndex('variants_sku_uq').on(t.sku), index('variants_product_idx').on(t.productId), check('variants_stock_chk', sql`${t.stock} >= 0`)]);

export const inventoryMovements = mysqlTable('inventory_movements', {
  id: id(),
  variantId: int('variant_id').notNull().references(() => productVariants.id, { onDelete: 'cascade' }),
  delta: int('delta').notNull(),
  reason: varchar('reason', { length: 140 }).notNull(),
  referenceId: int('reference_id'),
  createdAt: createdAt(),
}, (t) => [index('inv_variant_idx').on(t.variantId)]);

export const flashDeals = mysqlTable('flash_deals', {
  id: id(),
  variantId: int('variant_id').notNull().references(() => productVariants.id, { onDelete: 'cascade' }),
  dealPrice: int('deal_price').notNull(),
  startsAt: dateTime('starts_at').notNull(),
  endsAt: dateTime('ends_at').notNull(),
  quantityLimit: int('quantity_limit').notNull(),
  soldCount: int('sold_count').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index('flash_variant_idx').on(t.variantId), index('flash_window_idx').on(t.startsAt, t.endsAt)]);

export const wishlistItems = mysqlTable('wishlist_items', {
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: int('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.productId] })]);

export const productViews = mysqlTable('product_views', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: int('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  viewedAt: dateTime('viewed_at').notNull().default(now()),
}, (t) => [index('views_user_idx').on(t.userId, t.viewedAt)]);

export const searchLogs = mysqlTable('search_logs', {
  id: id(),
  term: varchar('term', { length: 100 }).notNull(),
  userId: int('user_id'),
  resultCount: int('result_count').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index('search_term_idx').on(t.term)]);

export const cartItems = mysqlTable('cart_items', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  variantId: int('variant_id').notNull().references(() => productVariants.id, { onDelete: 'cascade' }),
  quantity: int('quantity').notNull(),
  selected: flag('selected').default(true),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('cart_user_variant_uq').on(t.userId, t.variantId), check('cart_quantity_chk', sql`${t.quantity} > 0`)]);

export const coupons = mysqlTable('coupons', {
  id: id(),
  code: varchar('code', { length: 30 }).notNull(),
  description: varchar('description', { length: 140 }).notNull(),
  type: mysqlEnum('type', ['PERCENT', 'FIXED', 'FREE_SHIPPING']).notNull(),
  value: int('value').notNull(),
  minSpend: int('min_spend').notNull().default(0),
  maxDiscount: int('max_discount'),
  startsAt: dateTime('starts_at'),
  endsAt: dateTime('ends_at'),
  usageLimit: int('usage_limit'),
  usedCount: int('used_count').notNull().default(0),
  perUserLimit: int('per_user_limit').notNull().default(1),
  newUsersOnly: flag('new_users_only').default(false),
  isActive: flag('is_active').default(true),
  isPublic: flag('is_public').default(true),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('coupons_code_uq').on(t.code)]);

export const userCoupons = mysqlTable('user_coupons', {
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  couponId: int('coupon_id').notNull().references(() => coupons.id, { onDelete: 'cascade' }),
  claimedAt: dateTime('claimed_at').notNull().default(now()),
}, (t) => [primaryKey({ columns: [t.userId, t.couponId] })]);

export const orders = mysqlTable('orders', {
  id: id(),
  orderNumber: varchar('order_number', { length: 30 }).notNull(),
  userId: int('user_id').notNull().references(() => users.id),
  status: mysqlEnum('status', ['PENDING_PAYMENT', 'AWAITING_SHIPMENT', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']).notNull(),
  paymentStatus: mysqlEnum('payment_status', ['UNPAID', 'PAID', 'COD_PENDING', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED']).notNull().default('UNPAID'),
  paymentMethod: mysqlEnum('payment_method', ['CARD', 'CREDIT_BALANCE', 'COD']).notNull(),
  shippingMethod: mysqlEnum('shipping_method', ['STANDARD', 'EXPRESS']).notNull(),
  shippingAddress: json('shipping_address').$type<Record<string, string | null>>().notNull(),
  itemsSubtotal: int('items_subtotal').notNull(),
  productSavings: int('product_savings').notNull().default(0),
  couponId: int('coupon_id').references(() => coupons.id),
  couponCode: varchar('coupon_code', { length: 30 }),
  couponDiscount: int('coupon_discount').notNull().default(0),
  shippingFee: int('shipping_fee').notNull().default(0),
  tax: int('tax').notNull().default(0),
  total: int('total').notNull(),
  refundedAmount: int('refunded_amount').notNull().default(0),
  createdAt: createdAt(),
  paidAt: dateTime('paid_at'),
  deliveredAt: dateTime('delivered_at'),
  cancelledAt: dateTime('cancelled_at'),
}, (t) => [
  uniqueIndex('orders_number_uq').on(t.orderNumber), index('orders_user_idx').on(t.userId), index('orders_status_idx').on(t.status),
  check('orders_refund_chk', sql`${t.refundedAmount} >= 0 AND ${t.refundedAmount} <= ${t.total}`),
]);

export const orderItems = mysqlTable('order_items', {
  id: id(),
  orderId: int('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  productId: int('product_id').notNull().references(() => products.id),
  variantId: int('variant_id').notNull().references(() => productVariants.id),
  sellerId: int('seller_id').notNull().references(() => sellers.id),
  title: varchar('title', { length: 200 }).notNull(),
  image: varchar('image', { length: 500 }).notNull(),
  variantLabel: varchar('variant_label', { length: 200 }).notNull(),
  unitPrice: int('unit_price').notNull(),
  compareAtPrice: int('compare_at_price'),
  quantity: int('quantity').notNull(),
  returnedQuantity: int('returned_quantity').notNull().default(0),
  flashDealId: int('flash_deal_id'),
  shipmentId: int('shipment_id'),
}, (t) => [
  index('order_items_order_idx').on(t.orderId), index('order_items_seller_idx').on(t.sellerId),
  check('order_items_returned_chk', sql`${t.quantity} > 0 AND ${t.returnedQuantity} >= 0 AND ${t.returnedQuantity} <= ${t.quantity}`),
]);

export const payments = mysqlTable('payments', {
  id: id(),
  orderId: int('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  kind: mysqlEnum('kind', ['CHARGE', 'REFUND']).notNull().default('CHARGE'),
  method: mysqlEnum('method', ['CARD', 'CREDIT_BALANCE', 'COD']).notNull(),
  provider: varchar('provider', { length: 40 }).notNull(),
  status: mysqlEnum('status', ['SUCCEEDED', 'FAILED', 'PENDING']).notNull(),
  amount: int('amount').notNull(),
  reference: varchar('reference', { length: 80 }).notNull(),
  cardLast4: varchar('card_last4', { length: 4 }),
  cardBrand: varchar('card_brand', { length: 20 }),
  message: varchar('message', { length: 600 }),
  createdAt: createdAt(),
}, (t) => [index('payments_order_idx').on(t.orderId)]);

export const shipments = mysqlTable('shipments', {
  id: id(),
  orderId: int('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  sellerId: int('seller_id').notNull().references(() => sellers.id),
  carrier: varchar('carrier', { length: 40 }),
  trackingNumber: varchar('tracking_number', { length: 40 }),
  status: mysqlEnum('status', ['PENDING', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']).notNull().default('PENDING'),
  shippedAt: dateTime('shipped_at'),
  deliveredAt: dateTime('delivered_at'),
  lastEventAt: dateTime('last_event_at'),
  createdAt: createdAt(),
}, (t) => [index('shipments_order_idx').on(t.orderId), index('shipments_seller_idx').on(t.sellerId, t.status)]);

export const shipmentEvents = mysqlTable('shipment_events', {
  id: id(),
  shipmentId: int('shipment_id').notNull().references(() => shipments.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 30 }).notNull(),
  description: varchar('description', { length: 200 }).notNull(),
  location: varchar('location', { length: 140 }).notNull(),
  createdAt: createdAt(),
}, (t) => [index('events_shipment_idx').on(t.shipmentId)]);

export const reviews = mysqlTable('reviews', {
  id: id(),
  productId: int('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  orderItemId: int('order_item_id').references(() => orderItems.id),
  rating: int('rating').notNull(),
  body: text('body').notNull(),
  variantLabel: varchar('variant_label', { length: 200 }),
  helpfulCount: int('helpful_count').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index('reviews_product_idx').on(t.productId), uniqueIndex('reviews_order_item_uq').on(t.orderItemId), check('reviews_rating_chk', sql`${t.rating} BETWEEN 1 AND 5`)]);

export const returnRequests = mysqlTable('return_requests', {
  id: id(),
  orderId: int('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  userId: int('user_id').notNull().references(() => users.id),
  status: mysqlEnum('status', ['REQUESTED', 'APPROVED', 'REJECTED', 'REFUNDED']).notNull().default('REQUESTED'),
  reason: varchar('reason', { length: 120 }).notNull(),
  details: varchar('details', { length: 1000 }),
  refundDestination: mysqlEnum('refund_destination', ['ORIGINAL', 'CREDIT_BALANCE']).notNull(),
  refundAmount: int('refund_amount').notNull(),
  decisionNote: varchar('decision_note', { length: 500 }),
  createdAt: createdAt(),
  resolvedAt: dateTime('resolved_at'),
}, (t) => [index('returns_order_idx').on(t.orderId), index('returns_status_idx').on(t.status)]);

export const returnItems = mysqlTable('return_items', {
  id: id(),
  returnId: int('return_id').notNull().references(() => returnRequests.id, { onDelete: 'cascade' }),
  orderItemId: int('order_item_id').notNull().references(() => orderItems.id),
  quantity: int('quantity').notNull(),
}, (t) => [uniqueIndex('return_items_line_uq').on(t.returnId, t.orderItemId), index('return_items_return_idx').on(t.returnId), check('return_items_quantity_chk', sql`${t.quantity} > 0`)]);

export const supportTickets = mysqlTable('support_tickets', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  orderId: int('order_id').references(() => orders.id),
  subject: varchar('subject', { length: 120 }).notNull(),
  category: mysqlEnum('category', ['ORDER', 'SHIPPING', 'RETURN_REFUND', 'PAYMENT', 'ACCOUNT', 'OTHER']).notNull(),
  status: mysqlEnum('status', ['OPEN', 'AWAITING_CUSTOMER', 'RESOLVED', 'CLOSED']).notNull().default('OPEN'),
  createdAt: createdAt(),
  updatedAt: dateTime('updated_at').notNull().default(now()),
}, (t) => [index('tickets_user_idx').on(t.userId), index('tickets_status_idx').on(t.status)]);

export const ticketMessages = mysqlTable('ticket_messages', {
  id: id(),
  ticketId: int('ticket_id').notNull().references(() => supportTickets.id, { onDelete: 'cascade' }),
  authorId: int('author_id').notNull().references(() => users.id),
  isStaff: flag('is_staff').default(false),
  body: text('body').notNull(),
  createdAt: createdAt(),
}, (t) => [index('ticket_messages_ticket_idx').on(t.ticketId)]);

export const banners = mysqlTable('banners', {
  id: id(),
  title: varchar('title', { length: 80 }).notNull(),
  subtitle: varchar('subtitle', { length: 140 }),
  ctaLabel: varchar('cta_label', { length: 30 }).notNull().default('Shop now'),
  link: varchar('link', { length: 200 }).notNull().default('/'),
  background: varchar('background', { length: 200 }).notNull(),
  emoji: varchar('emoji', { length: 16 }),
  position: int('position').notNull().default(0),
  isActive: flag('is_active').default(true),
  createdAt: createdAt(),
});

export const auditLogs = mysqlTable('audit_logs', {
  id: id(),
  actorId: int('actor_id').references(() => users.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 60 }).notNull(),
  entity: varchar('entity', { length: 40 }).notNull(),
  entityId: int('entity_id'),
  details: text('details'),
  createdAt: createdAt(),
}, (t) => [index('audit_created_idx').on(t.createdAt)]);

/** Messages shown under the bell: order progress, refunds, support replies, price drops, new items. */
export const notifications = mysqlTable('notifications', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: mysqlEnum('type', ['ORDER', 'REFUND', 'SUPPORT', 'PRICE_DROP', 'NEW_ITEM', 'SELLER']).notNull(),
  title: varchar('title', { length: 140 }).notNull(),
  body: varchar('body', { length: 400 }).notNull(),
  link: varchar('link', { length: 300 }),
  readAt: dateTime('read_at'),
  createdAt: createdAt(),
}, (t) => [index('notifications_user_idx').on(t.userId, t.readAt)]);

export const storeFollows = mysqlTable('store_follows', {
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sellerId: int('seller_id').notNull().references(() => sellers.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.sellerId] })]);

/** One-time password reset links. Only the hash of the token is stored. */
export const passwordResets = mysqlTable('password_resets', {
  id: id(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  expiresAt: dateTime('expires_at').notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('password_resets_token_uq').on(t.tokenHash), index('password_resets_user_idx').on(t.userId)]);

/** Where an imported listing came from. The product itself lives in `products` like any other. */
export const importedProducts = mysqlTable('imported_products', {
  productId: int('product_id').primaryKey().references(() => products.id, { onDelete: 'cascade' }),
  source: varchar('source', { length: 40 }).notNull(),
  externalId: varchar('external_id', { length: 120 }).notNull(),
  sourceUrl: varchar('source_url', { length: 700 }).notNull(),
  sourceSeller: varchar('source_seller', { length: 120 }),
  /** Whole rupees, as shown by the source store. */
  pricePkr: int('price_pkr').notNull(),
  markupPercent: int('markup_percent').notNull(),
  isSample: flag('is_sample').default(false),
  lastCheckedAt: dateTime('last_checked_at').notNull().default(now()),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('imported_source_uq').on(t.source, t.externalId), check('imported_price_chk', sql`${t.pricePkr} > 0 AND ${t.markupPercent} >= 0`)]);
