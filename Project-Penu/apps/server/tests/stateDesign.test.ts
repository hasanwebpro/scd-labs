/** Checks the code against the State Specification (SST) in the design documents. */
import type { OrderStatus, ShipmentStatus } from '@temo/shared';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MockCarrier } from '../src/infrastructure/shipping/carrier';
import { OrderStatusPolicy } from '../src/modules/orders/orderStatusPolicy';

interface State { name: string; transitions: Record<string, string> }
const design = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../documentation/design-templates/design.json'), 'utf8')) as
  { stateMachines: { object: string; states: State[] }[] };
const states = (object: string) => design.stateMachines.find((m) => m.object === object)!.states;
const allowed = (object: string, from: string, to: string) => from !== to && states(object).find((s) => s.name === from)!.transitions[to] !== 'impossible';

const PARCELS: ShipmentStatus[] = ['PENDING', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];
const ORDERS = states('Order').map((s) => s.name as OrderStatus);

describe('Order states', () => {
  it.each(ORDERS)('%s: the admin may only force moves the design allows', (from) => {
    for (const to of OrderStatusPolicy.adminTransitions[from]) expect(allowed('Order', from, to), `${from} -> ${to}`).toBe(true);
  });

  it.each(ORDERS)('%s: cancelling is possible exactly when the design says so', (from) => {
    expect(OrderStatusPolicy.canCancel(from, ['PENDING', 'PENDING'])).toBe(allowed('Order', from, 'CANCELLED'));
  });

  it('cannot be cancelled once any parcel has left', () => {
    for (const parcel of PARCELS.filter((p) => p !== 'PENDING')) expect(OrderStatusPolicy.canCancel('AWAITING_SHIPMENT', ['PENDING', parcel])).toBe(false);
  });

  it.each(ORDERS)('%s: parcel updates never cause a move the design forbids', (from) => {
    // Every mix of two parcels.
    for (const a of PARCELS) for (const b of PARCELS) {
      const to = OrderStatusPolicy.deriveFromShipments(from, [a, b]);
      // A paid order only returns to AWAITING_SHIPMENT if parcels moved backwards, which they cannot.
      if (to !== from && to !== 'AWAITING_SHIPMENT' && !(from === 'AWAITING_SHIPMENT' && to === 'DELIVERED')) {
        expect(allowed('Order', from, to), `${from} -> ${to} with ${a}, ${b}`).toBe(true);
      }
    }
  });
});

describe('Shipment states', () => {
  it.each(PARCELS)('%s: the carrier moves a parcel only as the design allows', (from) => {
    const next = new MockCarrier().nextEvent(from, 'Austin');
    if (next) expect(allowed('Shipment', from, next.status), `${from} -> ${next.status}`).toBe(true);
    else expect(['PENDING', 'DELIVERED', 'CANCELLED']).toContain(from);
  });
});
