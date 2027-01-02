/** The expiry job picks its orders first and cancels them afterwards; a buyer may pay in between. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { queryRows } from '../src/db/sql';
import { DrizzleOrderRepository } from '../src/modules/orders/order.repository';
import { CARD_OK, client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
beforeAll(async () => { ctx = await setupApp(); });
afterAll(() => ctx.close());

describe('unpaid order expiry', () => {
  it('leaves an order alone if it was paid after the job picked it', async () => {
    const c = client(ctx.app);
    await login(c, 'shopper@temo.test', 'Shopper123!');
    const [address] = (await c.get('/api/account/addresses')).body.items as { id: number }[];
    const placed = await c.post('/api/orders', { addressId: address.id, shippingMethod: 'STANDARD', payment: { method: 'CARD', card: CARD_OK } });
    expect(placed.body.payment.status).toBe('SUCCEEDED');
    const stale = vi.spyOn(DrizzleOrderRepository.prototype, 'expiredUnpaid').mockResolvedValue([placed.body.orderId]);
    await ctx.container.orders.expireUnpaid(30);
    stale.mockRestore();
    const [order] = await queryRows<{ status: string }>(ctx.container.db, sql`SELECT status FROM orders WHERE id = ${placed.body.orderId}`);
    expect(order.status).toBe('AWAITING_SHIPMENT');
  });
});
