import { describe, expect, it } from 'vitest';
import { MockCardGateway } from '../src/infrastructure/payments/mockCardGateway';
import { OrderStatusPolicy } from '../src/modules/orders/orderStatusPolicy';
import { FixedAmountRule, FreeShippingRule, PercentOffRule } from '../src/modules/promotions/couponRules';
import { toFtsQuery } from '../src/modules/catalog/product.repository';
import { TieredShippingRatePolicy } from '../src/infrastructure/shipping/shippingRates';

const coupon = (o: object) => ({ id: 1, code: 'X', description: '', type: 'PERCENT', value: 10, minSpend: 0, maxDiscount: null, startsAt: null, endsAt: null, usageLimit: null, usedCount: 0, perUserLimit: 1, newUsersOnly: false, isActive: true, isPublic: true, createdAt: '', ...o }) as never;

describe('domain rules', () => {
  it('validates card numbers with Luhn and detects brands', () => {
    expect(MockCardGateway.luhnValid('4242424242424242')).toBe(true);
    expect(MockCardGateway.luhnValid('4242424242424241')).toBe(false);
    expect(MockCardGateway.brandOf('5555555555554444')).toBe('Mastercard');
  });
  it('declines the test decline card and expired cards', async () => {
    const gw = new MockCardGateway({ now: () => new Date('2026-12-19') });
    const pay = (number: string, expYear = 2030) => gw.charge({ orderId: 1, userId: 1, amount: 100, payment: { method: 'CARD', card: { number, expMonth: 1, expYear, cvc: '123', name: 'A' } } });
    expect((await pay('4242424242424242')).status).toBe('SUCCEEDED');
    expect((await pay('4000000000000002')).status).toBe('FAILED');
    expect((await pay('4242424242424242', 2020)).message).toMatch(/expired/);
  });
  it('applies coupon strategies with caps', () => {
    expect(new PercentOffRule().apply(coupon({ value: 50, maxDiscount: 500 }), { merchandise: 3000, shippingFee: 0 }).itemDiscount).toBe(500);
    expect(new FixedAmountRule().apply(coupon({ type: 'FIXED', value: 1000 }), { merchandise: 600, shippingFee: 0 }).itemDiscount).toBe(600);
    expect(new FreeShippingRule().apply(coupon({ type: 'FREE_SHIPPING' }), { merchandise: 600, shippingFee: 399 }).shippingDiscount).toBe(399);
  });
  it('derives order status from shipments', () => {
    expect(OrderStatusPolicy.deriveFromShipments('AWAITING_SHIPMENT', ['PENDING', 'SHIPPED'])).toBe('SHIPPED');
    expect(OrderStatusPolicy.deriveFromShipments('SHIPPED', ['DELIVERED', 'DELIVERED'])).toBe('DELIVERED');
    expect(OrderStatusPolicy.canCancel('AWAITING_SHIPMENT', ['PENDING', 'SHIPPED'])).toBe(false);
  });
  it('builds safe FTS queries', () => {
    expect(toFtsQuery('wireless "ear*buds')).toBe('+wireless* +ear* +bud*'); // MySQL boolean-mode syntax
    expect(toFtsQuery('Dresses & glasses')).toBe('+dress* +glass*');
    expect(toFtsQuery('  ')).toBeNull();
  });
  it('computes tiered shipping fees', () => {
    const p = new TieredShippingRatePolicy({ standardFee: 399, standardFreeAt: 1000, expressFee: 1299, expressFreeAt: 4900 });
    expect(p.quote('STANDARD', 999).fee).toBe(399);
    expect(p.quote('STANDARD', 1000).fee).toBe(0);
    expect(p.quote('EXPRESS', 5000).fee).toBe(0);
  });
});
