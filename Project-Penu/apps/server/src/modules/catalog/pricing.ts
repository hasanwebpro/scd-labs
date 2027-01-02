import type { FlashDealDTO } from '@temo/shared';
import type { FlashDealRow } from '../promotions/flashDeal.repository';

/** Domain rule: a running flash deal overrides the list price while units remain. */
export interface PricedVariant { price: number; compareAtPrice: number | null }

export const toFlashDealDTO = (d: FlashDealRow, now: Date): FlashDealDTO => ({
  id: d.id, variantId: d.variantId, productId: d.productId, dealPrice: d.dealPrice, startsAt: d.startsAt, endsAt: d.endsAt,
  quantityLimit: d.quantityLimit, soldCount: d.soldCount,
  isActive: new Date(d.startsAt) <= now && new Date(d.endsAt) > now && d.soldCount < d.quantityLimit,
});

export function effectivePrice(v: PricedVariant, deal: FlashDealRow | undefined): { price: number; compareAt: number | null } {
  if (deal && deal.dealPrice < v.price) return { price: deal.dealPrice, compareAt: Math.max(v.compareAtPrice ?? 0, v.price) };
  return { price: v.price, compareAt: v.compareAtPrice };
}

export const variantLabel = (attrs: Record<string, string>): string =>
  Object.entries(attrs).map(([k, v]) => `${k}: ${v}`).join(', ') || 'Default';
