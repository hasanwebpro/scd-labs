import type { ShipmentStatus } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../core/errors';
import type { UnitOfWork } from '../../db/transaction';
import type { ShippingCarrier } from '../../infrastructure/shipping/carrier';
import type { ProductRepository } from '../catalog/product.repository';
import type { Notifier } from '../notifications/notification.service';
import type { OrderRepository } from '../orders/order.repository';
import { OrderStatusPolicy } from '../orders/orderStatusPolicy';

/** Fulfilment lifecycle: one shipment per seller per order, advanced by sellers, the carrier and buyers. */
export class FulfillmentService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly products: ProductRepository,
    private readonly carrier: ShippingCarrier,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly notifier: Notifier,
  ) {}

  /** Called (inside the payment transaction) when an order is paid or confirmed as cash on delivery. */
  async onOrderPaid(orderId: number, paymentStatus: 'PAID' | 'COD_PENDING'): Promise<void> {
    const agg = (await this.orders.aggregate(orderId))!;
    const now = this.clock.now().toISOString();
    await this.orders.update(orderId, { status: 'AWAITING_SHIPMENT', paymentStatus, paidAt: paymentStatus === 'PAID' ? now : null });
    const sellerIds = [...new Set(agg.items.map((i) => i.sellerId))];
    for (const sellerId of sellerIds) {
      const shipment = await this.orders.createShipment(orderId, sellerId);
      await this.notifier.notifySeller(sellerId, { type: 'SELLER', title: 'New order to ship', body: `Order ${agg.order.orderNumber} is waiting for you.`, link: '/seller/orders' });
      for (const i of agg.items.filter((i) => i.sellerId === sellerId)) await this.orders.updateItem(i.id, { shipmentId: shipment.id });
    }
    for (const i of agg.items) await this.products.incrementSold(i.productId, i.quantity);
    await this.notifier.notify(agg.order.userId, { type: 'ORDER', title: 'Order confirmed', body: `We received order ${agg.order.orderNumber} and are preparing it.`, link: `/account/orders/${orderId}` });
  }

  async ship(sellerId: number | null, shipmentId: number, carrierName?: string): Promise<void> {
    await this.uow.run(async () => {
      const s = await this.lockedShipment(shipmentId);
      if (sellerId !== null && s.sellerId !== sellerId) throw new ForbiddenError();
      if (s.status !== 'PENDING') throw new BusinessRuleError('This parcel has already been shipped');
      const order = (await this.orders.findById(s.orderId))!;
      if (order.status === 'CANCELLED' || order.status === 'PENDING_PAYMENT') throw new BusinessRuleError('This order cannot be shipped');
      const ev = this.carrier.firstEvent();
      await this.orders.updateShipment(shipmentId, {
        status: 'SHIPPED', carrier: carrierName || this.carrier.name, trackingNumber: this.carrier.createTrackingNumber(), shippedAt: this.clock.now().toISOString(),
      });
      await this.orders.addShipmentEvent(shipmentId, ev);
      await this.notifier.notify(order.userId, { type: 'ORDER', title: 'Your parcel is on its way', body: `A parcel from order ${order.orderNumber} has shipped.`, link: `/account/orders/${order.id}` });
      await this.syncOrder(s.orderId);
    });
  }

  /** Moves a parcel to its next carrier scan (used by the demo simulator, sellers and admins). */
  async advance(shipmentId: number, sellerId: number | null = null): Promise<ShipmentStatus> {
    return await this.uow.run(async () => {
      const s = await this.lockedShipment(shipmentId);
      if (sellerId !== null && s.sellerId !== sellerId) throw new ForbiddenError();
      const order = (await this.orders.findById(s.orderId))!;
      const next = this.carrier.nextEvent(s.status, order.shippingAddress.city ?? 'Destination');
      if (!next) throw new BusinessRuleError(s.status === 'PENDING' ? 'Ship the parcel first' : 'This parcel is already delivered');
      await this.applyEvent(s.id, next.status, next.description, next.location);
      await this.syncOrder(s.orderId);
      return next.status;
    });
  }

  /** Buyer confirms receipt: any parcel still on its way is marked delivered. */
  async confirmReceived(userId: number, orderId: number): Promise<void> {
    await this.uow.run(async () => {
      await this.orders.lockOrder(orderId);
      const order = await this.orders.findById(orderId);
      if (!order) throw new NotFoundError('Order');
      if (order.userId !== userId) throw new ForbiddenError();
      const ships = await this.orders.shipmentsForOrder(orderId);
      const open = ships.filter((s) => ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(s.status));
      if (!open.length) throw new BusinessRuleError('Nothing to confirm yet — your parcels have not shipped');
      for (const s of open) await this.applyEvent(s.id, 'DELIVERED', 'Buyer confirmed the parcel was received', order.shippingAddress.city ?? 'Destination');
      await this.syncOrder(orderId);
    });
  }

  /** Support override: finishes every parcel on its way. Refused while any parcel has not been shipped. */
  async deliverAll(orderId: number): Promise<void> {
    await this.uow.run(async () => {
      await this.orders.lockOrder(orderId);
      const parcels = (await this.orders.shipmentsForOrder(orderId)).filter((s) => s.status !== 'CANCELLED');
      if (parcels.some((s) => s.status === 'PENDING')) {
        throw new BusinessRuleError('A parcel has not been shipped yet, so the order cannot be marked delivered', 'UNSHIPPED_PARCEL');
      }
      for (const s of parcels.filter((s) => s.status !== 'DELIVERED')) {
        while (await this.advance(s.id) !== 'DELIVERED') { /* step the parcel through each scan */ }
      }
    });
  }

  /** Demo carrier simulator tick: advances every in-flight parcel whose last scan is older than `minAgeMs`. */
  async simulateTick(minAgeMs: number): Promise<number> {
    const cutoff = new Date(this.clock.now().getTime() - minAgeMs).toISOString();
    const due = await this.orders.shipmentsInFlight(cutoff);
    for (const s of due) {
      try {
        await this.advance(s.id);
      } catch (err) {
        if (!(err instanceof BusinessRuleError)) throw err; // a business error only means the parcel already moved
      }
    }
    return due.length;
  }

  /** Locks the parcel's order, then reads the parcel, so it cannot change underneath us. */
  private async lockedShipment(shipmentId: number) {
    const found = await this.orders.findShipment(shipmentId);
    if (!found) throw new NotFoundError('Shipment');
    await this.orders.lockOrder(found.orderId);
    return (await this.orders.findShipment(shipmentId))!;
  }

  private async applyEvent(shipmentId: number, status: ShipmentStatus, description: string, location: string) {
    const now = this.clock.now().toISOString();
    await this.orders.updateShipment(shipmentId, { status, ...(status === 'DELIVERED' ? { deliveredAt: now } : {}) });
    await this.orders.addShipmentEvent(shipmentId, { status, description, location });
  }

  /** Re-derives the order status from its shipments; captures cash-on-delivery money on delivery. */
  async syncOrder(orderId: number): Promise<void> {
    const order = (await this.orders.findById(orderId))!;
    const ships = await this.orders.shipmentsForOrder(orderId);
    const status = OrderStatusPolicy.deriveFromShipments(order.status, ships.map((s) => s.status));
    const now = this.clock.now().toISOString();
    if (status === 'DELIVERED' && order.status !== 'DELIVERED') {
      await this.orders.update(orderId, { status, deliveredAt: now });
      await this.notifier.notify(order.userId, { type: 'ORDER', title: 'Order delivered', body: `Order ${order.orderNumber} has arrived. Tell others what you think of it.`, link: `/account/orders/${orderId}` });
      if (order.paymentStatus === 'COD_PENDING') {
        await this.orders.addPayment({ orderId, kind: 'CHARGE', method: 'COD', provider: 'cash-on-delivery', status: 'SUCCEEDED', amount: order.total,
          reference: `COD_COLLECTED_${orderId}`, message: 'Cash collected by courier on delivery' });
        await this.orders.update(orderId, { paymentStatus: 'PAID', paidAt: now });
      }
    } else if (status !== order.status) {
      await this.orders.update(orderId, { status });
    }
  }
}
