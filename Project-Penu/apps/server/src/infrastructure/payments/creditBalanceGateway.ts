import { newReference, type ChargeRequest, type ChargeResult, type PaymentGateway, type RefundRequest, type RefundResult } from './paymentGateway';

/** Port to the customer's stored credit balance (implemented by the user repository). */
export interface CreditWallet {
  /** Holds the row until the transaction ends, so competing requests take turns. */
  lockUser(userId: number): Promise<void>;
  getBalance(userId: number): Promise<number>;
  adjustBalance(userId: number, delta: number): Promise<void>;
}

/** Pays from the shopper's Penu credit balance (a real ledger in our database). */
export class CreditBalanceGateway implements PaymentGateway {
  readonly method = 'CREDIT_BALANCE' as const;
  readonly provider = 'temo-credit';
  constructor(private readonly wallet: CreditWallet) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    await this.wallet.lockUser(req.userId);
    const balance = await this.wallet.getBalance(req.userId);
    if (balance < req.amount) {
      return { status: 'FAILED', reference: newReference('cb'), message: 'Not enough credit balance for this order' };
    }
    await this.wallet.adjustBalance(req.userId, -req.amount);
    return { status: 'SUCCEEDED', reference: newReference('cb'), message: 'Paid with credit balance' };
  }

  async refund(req: RefundRequest): Promise<RefundResult> {
    await this.wallet.adjustBalance(req.userId, req.amount);
    return { status: 'SUCCEEDED', reference: newReference('cbr'), message: 'Refunded to credit balance' };
  }
}
