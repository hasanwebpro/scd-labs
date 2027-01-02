/**
 * Typed API surface, grouped by bounded context. Components never call fetch directly —
 * they depend on these functions (and the React Query hooks built on them).
 */
import type {
  AddressDTO, AdminStatsDTO, AuditLogDTO, BannerDTO, CartDTO, CategoryDTO, CouponDTO, ExternalProductDTO, FlashDealDTO, HomeDTO,
  ImportedProductDTO, ImportProductsInput, ImportResultDTO, ImportSearchDTO, ImportStoreDTO, NotificationDTO, OrderDTO,
  Paginated, PaymentInput, PriceBreakdownDTO, ProductCardDTO, ProductDetailDTO, ProductInput, ReturnDTO, ReviewDTO,
  SearchSuggestionDTO, SellerDTO, SellerShipmentDTO, SellerStatsDTO, ShippingMethod, TicketDTO, UserDTO, VariantDTO,
} from '@temo/shared';
import { http } from './http';

type Items<T> = { items: T[] };
export type SellerProductRow = ProductCardDTO & { variants: VariantDTO[] };

export const authApi = {
  me: () => http.get<{ user: UserDTO | null }>('/auth/me'),
  login: (b: { email: string; password: string }) => http.post<{ user: UserDTO }>('/auth/login', b),
  register: (b: { name: string; email: string; password: string }) => http.post<{ user: UserDTO }>('/auth/register', b),
  logout: () => http.post<void>('/auth/logout'),
  changePassword: (b: { currentPassword: string; newPassword: string }) => http.post<void>('/auth/change-password', b),
  forgotPassword: (email: string) => http.post<{ message: string }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, newPassword: string) => http.post<void>('/auth/reset-password', { token, newPassword }),
};

export const notificationApi = {
  list: (page = 1) => http.get<Paginated<NotificationDTO>>('/notifications', { page }),
  unread: () => http.get<{ unread: number }>('/notifications/unread-count'),
  markRead: (ids?: number[]) => http.post<void>('/notifications/read', ids ? { ids } : {}),
};

export const followApi = {
  follow: (sellerId: number) => http.put<void>(`/stores/${sellerId}/follow`),
  unfollow: (sellerId: number) => http.del<void>(`/stores/${sellerId}/follow`),
};

/** Reading products from Pakistani stores and listing them here (administrators only). */
export const importApi = {
  stores: () => http.get<Items<ImportStoreDTO> & { pkrPerUsd: number }>('/admin/import/stores'),
  search: (p: { store: string; q: string; page: number }) => http.get<ImportSearchDTO>('/admin/import/search', p),
  preview: (url: string) => http.post<ExternalProductDTO>('/admin/import/preview', { url }),
  save: (b: { items: ExternalProductDTO[] } & Omit<ImportProductsInput, 'items'>) => http.post<ImportResultDTO>('/admin/import', b),
  products: (page = 1) => http.get<Paginated<ImportedProductDTO>>('/admin/import/products', { page }),
  refresh: (productId: number) => http.post<ImportedProductDTO>(`/admin/import/products/${productId}/refresh`),
};

export const accountApi = {
  updateProfile: (b: { name: string; phone?: string | null }) => http.patch<{ user: UserDTO }>('/account/profile', b),
  addresses: () => http.get<Items<AddressDTO>>('/account/addresses'),
  addAddress: (b: Omit<AddressDTO, 'id' | 'isDefault'> & { isDefault?: boolean }) => http.post<AddressDTO>('/account/addresses', b),
  updateAddress: (id: number, b: Omit<AddressDTO, 'id' | 'isDefault'> & { isDefault?: boolean }) => http.put<AddressDTO>(`/account/addresses/${id}`, b),
  deleteAddress: (id: number) => http.del<void>(`/account/addresses/${id}`),
};

export interface ProductSearchParams {
  q?: string; category?: string; minPrice?: number; maxPrice?: number; minRating?: number; freeShipping?: boolean; onSale?: boolean;
  seller?: string; sort?: string; page?: number; pageSize?: number;
}
export const catalogApi = {
  home: () => http.get<HomeDTO>('/catalog/home'),
  lightningDeals: () => http.get<{ endsAt: string | null; items: ProductCardDTO[] }>('/catalog/lightning-deals'),
  categories: () => http.get<Items<CategoryDTO>>('/catalog/categories'),
  search: (p: ProductSearchParams) => http.get<Paginated<ProductCardDTO> & { appliedCategory: CategoryDTO | null }>('/catalog/products', { ...p }),
  product: (slug: string) => http.get<ProductDetailDTO>(`/catalog/products/${encodeURIComponent(slug)}`),
  similar: (id: number) => http.get<Items<ProductCardDTO>>(`/catalog/products/${id}/similar`),
  suggestions: (q: string) => http.get<Items<SearchSuggestionDTO>>('/catalog/search/suggestions', { q }),
  feed: (p: { category?: string; page: number; pageSize?: number }) => http.get<Paginated<ProductCardDTO>>('/catalog/feed', p),
  store: (slug: string) => http.get<SellerDTO>(`/catalog/stores/${slug}`),
  recentlyViewed: () => http.get<Items<ProductCardDTO>>('/catalog/recently-viewed'),
  clearRecentlyViewed: () => http.del<void>('/catalog/recently-viewed'),
  coupons: () => http.get<Items<CouponDTO>>('/catalog/coupons'),
  myCoupons: () => http.get<Items<CouponDTO>>('/catalog/coupons/mine'),
  claimCoupon: (code: string) => http.post<CouponDTO>('/catalog/coupons/claim', { code }),
};

export const reviewApi = {
  list: (productId: number, p: { rating?: number; sort?: string; page?: number }) => http.get<Paginated<ReviewDTO>>(`/reviews/product/${productId}`, p),
  create: (b: { orderItemId: number; rating: number; body: string }) => http.post<{ ok: true }>('/reviews', b),
  helpful: (id: number) => http.post<void>(`/reviews/${id}/helpful`),
};

export const wishlistApi = {
  list: () => http.get<Items<ProductCardDTO>>('/wishlist'),
  ids: () => http.get<{ ids: number[] }>('/wishlist/ids'),
  add: (productId: number) => http.put<void>(`/wishlist/${productId}`),
  remove: (productId: number) => http.del<void>(`/wishlist/${productId}`),
};

export const cartApi = {
  get: (p?: { shippingMethod?: ShippingMethod; couponCode?: string }) => http.get<CartDTO>('/cart', p),
  preview: (items: { variantId: number; quantity: number }[]) => http.post<CartDTO>('/cart/preview', { items }),
  add: (variantId: number, quantity: number) => http.post<CartDTO>('/cart/items', { variantId, quantity }),
  update: (id: number, b: { quantity?: number; selected?: boolean }) => http.patch<CartDTO>(`/cart/items/${id}`, b),
  remove: (ids: number[]) => http.post<CartDTO>('/cart/remove', { ids }),
  selectAll: (selected: boolean) => http.post<CartDTO>('/cart/select-all', { selected }),
  merge: (items: { variantId: number; quantity: number }[]) => http.post<CartDTO>('/cart/merge', { items }),
};

export const orderApi = {
  quote: (b: { shippingMethod: ShippingMethod; couponCode?: string | null }) => http.post<PriceBreakdownDTO>('/orders/quote', b),
  place: (b: { addressId: number; shippingMethod: ShippingMethod; couponCode?: string | null; payment: PaymentInput }) =>
    http.post<{ orderId: number; orderNumber: string; payment: { status: string; message: string } }>('/orders', b),
  list: (p: { tab?: string; q?: string; page?: number }) => http.get<Paginated<OrderDTO>>('/orders', p),
  get: (id: number) => http.get<OrderDTO>(`/orders/${id}`),
  pay: (id: number, payment: PaymentInput) => http.post<{ payment: { status: string; message: string }; order: OrderDTO }>(`/orders/${id}/pay`, payment),
  cancel: (id: number) => http.post<OrderDTO>(`/orders/${id}/cancel`),
  confirmReceived: (id: number) => http.post<OrderDTO>(`/orders/${id}/confirm-received`),
};

export const returnApi = {
  list: (page = 1) => http.get<Paginated<ReturnDTO>>('/returns', { page }),
  create: (orderId: number, b: { items: { orderItemId: number; quantity: number }[]; reason: string; details?: string; refundDestination: 'ORIGINAL' | 'CREDIT_BALANCE' }) =>
    http.post<ReturnDTO>(`/returns/orders/${orderId}`, b),
};

export const supportApi = {
  list: () => http.get<Paginated<TicketDTO>>('/support/tickets'),
  get: (id: number) => http.get<TicketDTO>(`/support/tickets/${id}`),
  open: (b: { subject: string; category: string; orderId?: number | null; message: string }) => http.post<TicketDTO>('/support/tickets', b),
  reply: (id: number, body: string) => http.post<TicketDTO>(`/support/tickets/${id}/messages`, { body }),
  setStatus: (id: number, status: string) => http.patch<TicketDTO>(`/support/tickets/${id}`, { status }),
};

export const sellerApi = {
  me: () => http.get<{ seller: SellerDTO | null }>('/seller/me'),
  apply: (b: { storeName: string; description: string }) => http.post<SellerDTO>('/seller/apply', b),
  updateStore: (b: { storeName: string; description: string }) => http.patch<SellerDTO>('/seller/me', b),
  stats: () => http.get<SellerStatsDTO>('/seller/stats'),
  products: (p: { q?: string; status?: string; page?: number }) => http.get<Paginated<SellerProductRow>>('/seller/products', p),
  product: (id: number) => http.get<ProductDetailDTO>(`/seller/products/${id}`),
  createProduct: (b: ProductInput) => http.post<ProductDetailDTO>('/seller/products', b),
  updateProduct: (id: number, b: ProductInput) => http.put<ProductDetailDTO>(`/seller/products/${id}`, b),
  setProductStatus: (id: number, status: string) => http.patch<void>(`/seller/products/${id}/status`, { status }),
  adjustStock: (variantId: number, delta: number, reason?: string) => http.post<{ stock: number }>(`/seller/variants/${variantId}/stock`, { delta, reason }),
  updatePrice: (variantId: number, price: number, compareAtPrice: number | null) => http.patch<void>(`/seller/variants/${variantId}/price`, { price, compareAtPrice }),
  orders: (p: { status?: string; page?: number }) => http.get<Paginated<SellerShipmentDTO>>('/seller/orders', p),
  ship: (shipmentId: number, carrier?: string) => http.post<void>(`/seller/shipments/${shipmentId}/ship`, { carrier }),
  advance: (shipmentId: number) => http.post<{ status: string }>(`/seller/shipments/${shipmentId}/advance`),
  returns: (p: { status?: string; page?: number }) => http.get<Paginated<ReturnDTO>>('/seller/returns', p),
  decideReturn: (id: number, approve: boolean, note?: string) => http.post<ReturnDTO>(`/seller/returns/${id}/decision`, { approve, note }),
  uploadImage: (file: File) => { const f = new FormData(); f.append('image', file); return http.post<{ url: string }>('/uploads/images', f); },
};

export const adminApi = {
  stats: () => http.get<AdminStatsDTO>('/admin/stats'),
  users: (p: { q?: string; role?: string; status?: string; page?: number }) => http.get<Paginated<UserDTO>>('/admin/users', p),
  updateUser: (id: number, b: { role?: string; status?: string }) => http.patch<UserDTO>(`/admin/users/${id}`, b),
  product: (id: number) => http.get<ProductDetailDTO>(`/admin/products/${id}`),
  createProduct: (b: ProductInput & { sellerId: number }) => http.post<ProductDetailDTO>('/admin/products', b),
  updateProduct: (id: number, b: ProductInput) => http.put<ProductDetailDTO>(`/admin/products/${id}`, b),
  sellers: (p: { q?: string; status?: string; page?: number }) => http.get<Paginated<SellerDTO & { ownerEmail?: string }>>('/admin/sellers', p),
  updateSeller: (id: number, status: string) => http.patch<SellerDTO>(`/admin/sellers/${id}`, { status }),
  products: (p: { q?: string; status?: string; page?: number }) => http.get<Paginated<SellerProductRow>>('/admin/products', p),
  setProductStatus: (id: number, status: string) => http.patch<void>(`/admin/products/${id}`, { status }),
  orders: (p: { q?: string; status?: string; page?: number }) => http.get<Paginated<OrderDTO>>('/admin/orders', p),
  setOrderStatus: (id: number, status: string) => http.post<OrderDTO>(`/admin/orders/${id}/status`, { status }),
  ship: (id: number) => http.post<unknown>(`/admin/shipments/${id}/ship`, {}),
  advanceShipment: (id: number) => http.post<{ status: string }>(`/admin/shipments/${id}/advance`),
  coupons: () => http.get<Items<CouponDTO>>('/admin/coupons'),
  createCoupon: (b: unknown) => http.post<CouponDTO>('/admin/coupons', b),
  updateCoupon: (id: number, b: unknown) => http.put<CouponDTO>(`/admin/coupons/${id}`, b),
  deleteCoupon: (id: number) => http.del<void>(`/admin/coupons/${id}`),
  deals: () => http.get<Items<FlashDealDTO & { productTitle: string }>>('/admin/flash-deals'),
  createDeal: (b: unknown) => http.post<FlashDealDTO>('/admin/flash-deals', b),
  updateDeal: (id: number, b: unknown) => http.put<FlashDealDTO>(`/admin/flash-deals/${id}`, b),
  deleteDeal: (id: number) => http.del<void>(`/admin/flash-deals/${id}`),
  banners: () => http.get<Items<BannerDTO>>('/admin/banners'),
  createBanner: (b: unknown) => http.post<BannerDTO>('/admin/banners', b),
  updateBanner: (id: number, b: unknown) => http.put<BannerDTO>(`/admin/banners/${id}`, b),
  deleteBanner: (id: number) => http.del<void>(`/admin/banners/${id}`),
  returns: (p: { status?: string; page?: number }) => http.get<Paginated<ReturnDTO>>('/admin/returns', p),
  decideReturn: (id: number, approve: boolean, note?: string) => http.post<ReturnDTO>(`/admin/returns/${id}/decision`, { approve, note }),
  tickets: (p: { status?: string; page?: number }) => http.get<Paginated<TicketDTO>>('/admin/tickets', p),
  ticket: (id: number) => http.get<TicketDTO>(`/admin/tickets/${id}`),
  replyTicket: (id: number, body: string) => http.post<TicketDTO>(`/admin/tickets/${id}/messages`, { body }),
  setTicketStatus: (id: number, status: string) => http.patch<TicketDTO>(`/admin/tickets/${id}`, { status }),
  createCategory: (b: { name: string; icon: string; parentId?: number | null }) => http.post<CategoryDTO>('/admin/categories', b),
  updateCategory: (id: number, b: { name: string; icon: string; parentId?: number | null }) => http.put<CategoryDTO>(`/admin/categories/${id}`, b),
  audit: (page = 1) => http.get<Paginated<AuditLogDTO>>('/admin/audit-logs', { page }),
};
