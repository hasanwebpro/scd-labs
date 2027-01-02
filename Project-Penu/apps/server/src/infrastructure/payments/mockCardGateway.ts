import type { Clock } from '../../core/clock';
import { newReference, type ChargeRequest, type ChargeResult, type PaymentGateway, type RefundRequest, type RefundResult } from './paymentGateway';

/**
 * DEMO card processor (university build). It performs real validation (Luhn checksum,
 * expiry, CVC length, brand detection) but never moves money. Test cards:
 *   4242 4242 4242 4242 → approved      4000 0000 0000 0002 → declined
 *   4000 0000 0000 9995 → insufficient funds   any other Luhn-valid number → approved
 */
export class MockCardGateway implements PaymentGateway {
  readonly method = 'CARD' as const;
  readonly provider = 'temo-demo-card';
  constructor(private readonly clock: Clock) {}

  static luhnValid(num: string): boolean {
    let sum = 0;
    let dbl = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = Number(num[i]);
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  static brandOf(num: string): string {
    if (/^4/.test(num)) return 'Visa';
    if (/^(5[1-5]|2[2-7])/.test(num)) return 'Mastercard';
    if (/^3[47]/.test(num)) return 'Amex';
    if (/^6(011|5)/.test(num)) return 'Discover';
    return 'Card';
  }

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    if (req.payment.method !== 'CARD') throw new Error('MockCardGateway only handles CARD payments');
    const { number, expMonth, expYear, cvc } = req.payment.card;
    const last4 = number.slice(-4);
    const brand = MockCardGateway.brandOf(number);
    const fail = (message: string): ChargeResult => ({ status: 'FAILED', reference: newReference('ch'), message, cardLast4: last4, cardBrand: brand });
    if (!MockCardGateway.luhnValid(number)) return fail('Card number is invalid');
    const now = this.clock.now();
    const expiry = new Date(Date.UTC(expYear, expMonth, 1)); // first day after expiry month
    if (expiry <= now) return fail('Card has expired');
    if (brand === 'Amex' ? cvc.length !== 4 : cvc.length !== 3) return fail('Security code is invalid');
    if (number === '4000000000000002') return fail('Your card was declined');
    if (number === '4000000000009995') return fail('Insufficient funds');
    return { status: 'SUCCEEDED', reference: newReference('ch'), message: 'Approved (demo processor)', cardLast4: last4, cardBrand: brand };
  }

  async refund(req: RefundRequest): Promise<RefundResult> {
    return { status: 'SUCCEEDED', reference: newReference('re'), message: `Refund of original charge ${req.originalReference} (demo processor)` };
  }
}
