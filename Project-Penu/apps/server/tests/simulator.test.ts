/** The delivery simulator may skip a parcel that already moved, but must not hide real faults. */
import { describe, expect, it, vi } from 'vitest';
import { BusinessRuleError } from '../src/core/errors';
import { FulfillmentService } from '../src/modules/shipping/fulfillment.service';

function simulatorFailingWith(error: Error) {
  const orders = { shipmentsInFlight: async () => [{ id: 1 }] };
  const service = new FulfillmentService(orders as never, {} as never, {} as never, { now: () => new Date() }, {} as never, {} as never);
  vi.spyOn(service, 'advance').mockRejectedValue(error);
  return service.simulateTick(1000);
}

describe('delivery simulator', () => {
  it('skips a parcel that someone else already moved', async () => {
    await expect(simulatorFailingWith(new BusinessRuleError('This parcel is already delivered'))).resolves.toBe(1);
  });

  it('reports a database fault instead of ignoring it', async () => {
    await expect(simulatorFailingWith(new Error('connection lost'))).rejects.toThrow('connection lost');
  });
});
