/**
 * Request validation schemas shared by the API (authoritative validation) and the
 * web client (instant form feedback). Keeping them in one package avoids drift.
 */
import { z } from 'zod';
import {
  COUPON_TYPES, PAYMENT_METHODS, PRODUCT_STATUSES, REFUND_DESTINATIONS, ROLES, SELLER_STATUSES,
  SHIPPING_METHODS, SORT_OPTIONS, TICKET_CATEGORIES, TICKET_STATUSES, USER_STATUSES, ORDER_STATUSES,
} from './enums';

const money = z.number().int().nonnegative(); // integer cents
const id = z.coerce.number().int().positive();

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72)
    .regex(/[A-Za-z]/, 'Password needs a letter')
    .regex(/[0-9]/, 'Password needs a number'),
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().max(30).optional().nullable(),
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: registerSchema.shape.password,
});

export const forgotPasswordSchema = z.object({ email: loginSchema.shape.email });
export const resetPasswordSchema = z.object({ token: z.string().trim().min(10).max(200), newPassword: registerSchema.shape.password });
export const markReadSchema = z.object({ ids: z.array(z.number().int().positive()).max(200).optional() });

export const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(5).max(30),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).optional().nullable(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(12),
  country: z.string().trim().min(2).max(60),
  isDefault: z.boolean().optional(),
});

export const productQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  freeShipping: z.stringbool().optional(), // z.coerce would read the text "false" as true
  onSale: z.stringbool().optional(),
  seller: z.string().trim().max(80).optional(),
  sort: z.enum(SORT_OPTIONS).default('relevance'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const variantInputSchema = z.object({
  id: z.number().int().positive().optional(),
  sku: z.string().trim().min(2).max(60),
  attributes: z.record(z.string(), z.string().max(40)).default({}),
  price: money.min(1, 'Price must be greater than 0'),
  compareAtPrice: money.optional().nullable(),
  stock: z.number().int().min(0).max(1_000_000),
});
export const productInputSchema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10).max(5000),
  categoryId: z.number().int().positive(),
  images: z.array(z.string().trim().min(1).max(500)).min(1, 'Add at least one image').max(8),
  tags: z.array(z.string().trim().min(1).max(30)).max(15).default([]),
  freeShipping: z.boolean().default(true),
  status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE']).default('ACTIVE'),
  variants: z.array(variantInputSchema).min(1, 'Add at least one variant').max(50),
});
export type ProductInput = z.infer<typeof productInputSchema>;
export const stockAdjustSchema = z.object({ delta: z.number().int().min(-100000).max(100000), reason: z.string().trim().max(120).optional() });
export const priceUpdateSchema = z.object({ price: money.min(1), compareAtPrice: money.optional().nullable() });

export const addToCartSchema = z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) });
export const updateCartItemSchema = z.object({ quantity: z.number().int().min(1).max(99).optional(), selected: z.boolean().optional() });
export const mergeCartSchema = z.object({ items: z.array(addToCartSchema).max(100) });

export const cardSchema = z.object({
  number: z.string().transform((v) => v.replace(/\s+/g, '')).pipe(z.string().regex(/^\d{12,19}$/, 'Invalid card number')),
  expMonth: z.coerce.number().int().min(1).max(12),
  expYear: z.coerce.number().int().min(2000).max(2100),
  cvc: z.string().regex(/^\d{3,4}$/, 'Invalid CVC'),
  name: z.string().trim().min(2).max(80),
});
export const paymentSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('CARD'), card: cardSchema }),
  z.object({ method: z.literal('CREDIT_BALANCE') }),
  z.object({ method: z.literal('COD') }),
]);
export type PaymentInput = z.infer<typeof paymentSchema>;
export const checkoutQuoteSchema = z.object({
  shippingMethod: z.enum(SHIPPING_METHODS).default('STANDARD'),
  couponCode: z.string().trim().toUpperCase().max(40).optional().nullable(),
});
export const placeOrderSchema = checkoutQuoteSchema.extend({
  addressId: z.number().int().positive(),
  payment: paymentSchema,
});

export const reviewSchema = z.object({
  orderItemId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(5, 'Tell others a bit more (5+ characters)').max(2000),
});
export const returnRequestSchema = z.object({
  items: z.array(z.object({ orderItemId: z.number().int().positive(), quantity: z.number().int().min(1) })).min(1),
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(1000).optional().nullable(),
  refundDestination: z.enum(REFUND_DESTINATIONS).default('ORIGINAL'),
});
export const returnDecisionSchema = z.object({ approve: z.boolean(), note: z.string().trim().max(500).optional() });

export const ticketCreateSchema = z.object({
  subject: z.string().trim().min(4).max(120),
  category: z.enum(TICKET_CATEGORIES),
  orderId: z.number().int().positive().optional().nullable(),
  message: z.string().trim().min(5).max(4000),
});
export const ticketMessageSchema = z.object({ body: z.string().trim().min(1).max(4000) });
export const ticketStatusSchema = z.object({ status: z.enum(TICKET_STATUSES) });

export const sellerApplySchema = z.object({
  storeName: z.string().trim().min(3).max(60),
  description: z.string().trim().min(10).max(500),
});
export const shipSchema = z.object({ carrier: z.string().trim().min(2).max(40).default('Penu Logistics') });

export const couponInputSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, 'Use 3-30 letters, numbers, - or _'),
  description: z.string().trim().min(3).max(140),
  type: z.enum(COUPON_TYPES),
  value: z.number().int().min(0), // percent (1-100) or cents
  minSpend: money.default(0),
  maxDiscount: money.optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  perUserLimit: z.number().int().positive().default(1),
  newUsersOnly: z.boolean().default(false),
  isActive: z.boolean().default(true),
  isPublic: z.boolean().default(true),
}).refine((c) => c.type !== 'PERCENT' || (c.value >= 1 && c.value <= 100), { message: 'Percent must be 1-100', path: ['value'] })
  .refine((c) => !c.startsAt || !c.endsAt || new Date(c.endsAt) > new Date(c.startsAt), { message: 'The coupon must end after it starts', path: ['endsAt'] });
export const flashDealInputSchema = z.object({
  variantId: z.number().int().positive(),
  dealPrice: money.min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  quantityLimit: z.number().int().positive(),
}).refine((d) => new Date(d.endsAt) > new Date(d.startsAt), { message: 'End must be after start', path: ['endsAt'] });
export const bannerInputSchema = z.object({
  title: z.string().trim().min(2).max(80),
  subtitle: z.string().trim().max(140).optional().nullable(),
  ctaLabel: z.string().trim().max(30).default('Shop now'),
  link: z.string().trim().max(200).default('/'),
  background: z.string().trim().max(200).default('linear-gradient(90deg,#fb7701,#ff9f1a)'),
  emoji: z.string().trim().max(16).optional().nullable(),
  position: z.number().int().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
});

export const adminUserUpdateSchema = z.object({ role: z.enum(ROLES).optional(), status: z.enum(USER_STATUSES).optional() });
export const adminSellerUpdateSchema = z.object({ status: z.enum(SELLER_STATUSES) });
export const adminProductUpdateSchema = z.object({ status: z.enum(PRODUCT_STATUSES) });
export const adminOrderStatusSchema = z.object({ status: z.enum(ORDER_STATUSES) });
export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  icon: z.string().trim().max(16).default('shopping-bag'),
  parentId: z.number().int().positive().optional().nullable(),
});

/** A product read from another store. Prices are whole rupees. */
export const externalProductSchema = z.object({
  source: z.string().trim().min(1).max(40),
  externalId: z.string().trim().min(1).max(120),
  title: z.string().trim().min(3, 'The title is too short').max(300),
  url: z.string().trim().max(700),
  images: z.array(z.string().trim().max(500).regex(/^(https:\/\/|\/static\/photos\/)/, 'Pictures must use https')).min(1, 'The item has no picture').max(8),
  pricePkr: z.number().int().min(1, 'The price must be at least 1 rupee').max(20_000_000),
  originalPricePkr: z.number().int().min(1).max(20_000_000).nullable(),
  sellerName: z.string().trim().max(120).nullable(),
  description: z.string().trim().max(4000),
  inStock: z.boolean(),
});
export const importSearchSchema = z.object({ store: z.string().min(1).max(40), q: z.string().trim().min(1, 'Type what to look for').max(80), page: z.coerce.number().int().min(1).max(20).default(1) });
export const importPreviewSchema = z.object({ url: z.string().trim().min(1, 'Paste a product link').max(2000) });
export const importProductsSchema = z.object({
  items: z.array(externalProductSchema).min(1, 'Choose at least one item').max(20, 'Import at most 20 items at a time'),
  categoryId: z.number().int().positive('Choose a category'),
  markupPercent: z.number().int().min(0, 'The markup cannot be negative').max(500),
  stock: z.number().int().min(1).max(10_000).default(20),
});
export type ImportProductsInput = z.infer<typeof importProductsSchema>;

export const idParam = z.object({ id });
export { PAYMENT_METHODS };
