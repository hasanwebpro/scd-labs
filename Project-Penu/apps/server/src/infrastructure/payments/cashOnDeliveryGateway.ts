import { newReference, type ChargeResult, type PaymentGateway, type RefundRequest, type RefundResult } from './paymentGateway';

/** Cash on delivery: the charge stays pending until the courier confirms delivery. */
export class CashOnDeliveryGateway implements PaymentGateway {
  readonly method = 'COD' as const;
  readonly provider = 'cash-on-delivery';
  async charge(): Promise<ChargeResult> {
    return { status: 'PENDING', reference: newReference('cod'), message: 'Pay in cash when your order arrives' };
  }
  async refund(_req: RefundRequest): Promise<RefundResult> {
    // COD money is returned as store credit by the refund policy; this gateway only records it.
    return { status: 'SUCCEEDED', reference: newReference('codr'), message: 'Cash on delivery refund recorded' };
  }
}
