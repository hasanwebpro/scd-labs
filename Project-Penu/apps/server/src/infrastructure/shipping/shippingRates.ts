import type { ShippingMethod } from '@temo/shared';
import { addDays } from '../../core/clock';

export interface ShippingQuote { fee: number; freeThreshold: number; etaDays: [number, number] }

/** Strategy for shipping fees, keyed by method. New methods plug in without touching checkout. */
export interface ShippingRatePolicy { quote(method: ShippingMethod, merchandiseTotal: number): ShippingQuote }

export class TieredShippingRatePolicy implements ShippingRatePolicy {
  constructor(private readonly cfg: { standardFee: number; standardFreeAt: number; expressFee: number; expressFreeAt: number }) {}
  quote(method: ShippingMethod, total: number): ShippingQuote {
    if (method === 'EXPRESS') {
      return { fee: total >= this.cfg.expressFreeAt ? 0 : this.cfg.expressFee, freeThreshold: this.cfg.expressFreeAt, etaDays: [3, 6] };
    }
    return { fee: total >= this.cfg.standardFreeAt ? 0 : this.cfg.standardFee, freeThreshold: this.cfg.standardFreeAt, etaDays: [7, 12] };
  }
}
export const etaRange = (from: Date, [a, b]: [number, number]) => ({ from: addDays(from, a).toISOString(), to: addDays(from, b).toISOString() });
