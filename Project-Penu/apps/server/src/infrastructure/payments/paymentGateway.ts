import type { PaymentInput, PaymentMethod } from '@temo/shared';

export interface ChargeRequest { orderId: number; userId: number; amount: number; payment: PaymentInput }
export interface ChargeResult {
  status: 'SUCCEEDED' | 'FAILED' | 'PENDING';
  reference: string;
  message: string;
  cardLast4?: string | null;
  cardBrand?: string | null;
}
export interface RefundRequest { orderId: number; userId: number; amount: number; originalReference: string }
export interface RefundResult { status: 'SUCCEEDED' | 'FAILED'; reference: string; message: string }

/**
 * Port for a payment provider (Strategy). Each payment method is one implementation,
 * so adding e.g. a real Stripe gateway means adding a class, not editing checkout (OCP).
 */
export interface PaymentGateway {
  readonly method: PaymentMethod;
  readonly provider: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(req: RefundRequest): Promise<RefundResult>;
}

export class PaymentGatewayRegistry {
  private readonly gateways = new Map<PaymentMethod, PaymentGateway>();
  constructor(gateways: PaymentGateway[]) { gateways.forEach((g) => this.gateways.set(g.method, g)); }
  get(method: PaymentMethod): PaymentGateway {
    const g = this.gateways.get(method);
    if (!g) throw new Error(`No payment gateway registered for ${method}`);
    return g;
  }
}

export const newReference = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.toUpperCase();
