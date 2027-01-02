import type { OrderStatus, ShipmentStatus } from '@temo/shared';

/** Order state machine rules, kept free of persistence so they can be unit-tested. */
export const OrderStatusPolicy = {
  /** Fulfilment status of a paid order, derived from its per-seller shipments. */
  deriveFromShipments(current: OrderStatus, shipments: ShipmentStatus[]): OrderStatus {
    if (current === 'PENDING_PAYMENT' || current === 'DELIVERED' || current === 'CANCELLED' || current === 'REFUNDED') return current;
    const live = shipments.filter((s) => s !== 'CANCELLED');
    if (!live.length) return current;
    if (live.every((s) => s === 'DELIVERED')) return 'DELIVERED';
    if (live.some((s) => s !== 'PENDING')) return 'SHIPPED';
    return 'AWAITING_SHIPMENT';
  },
  canCancel(status: OrderStatus, shipments: ShipmentStatus[]): boolean {
    if (status === 'PENDING_PAYMENT') return true;
    return status === 'AWAITING_SHIPMENT' && shipments.every((s) => s === 'PENDING');
  },
  /** Statuses an administrator may force (support overrides) from a given status. */
  adminTransitions: {
    PENDING_PAYMENT: ['CANCELLED'],
    AWAITING_SHIPMENT: ['CANCELLED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: [],
    CANCELLED: [],
    REFUNDED: [],
  } as Record<OrderStatus, OrderStatus[]>,
};
