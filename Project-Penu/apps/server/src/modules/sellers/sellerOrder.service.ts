import type { Paginated, SellerShipmentDTO, ShipmentStatus } from '@temo/shared';
import type { PageRequest } from '../../core/pagination';
import type { OrderRepository } from '../orders/order.repository';
import type { OrderService } from '../orders/order.service';

/** A seller sees only their own parcel (shipment) of each marketplace order. */
export class SellerOrderService {
  constructor(private readonly orders: OrderRepository, private readonly orderService: OrderService) {}

  async list(sellerId: number, status: ShipmentStatus | undefined, page: PageRequest): Promise<Paginated<SellerShipmentDTO>> {
    const { items, total } = await this.orders.sellerShipments(sellerId, status, page);
    const dtos = await this.orderService.present(await this.orders.aggregates([...new Set(items.map((i) => i.orderId))]));
    const out = items.flatMap(({ shipmentId, orderId }) => {
      const o = dtos.find((d) => d.id === orderId);
      const shipment = o?.shipments.find((s) => s.id === shipmentId);
      if (!o || !shipment) return [];
      const own = o.items.filter((i) => shipment.itemIds.includes(i.id));
      return [{
        shipment, orderId, orderNumber: o.orderNumber, orderStatus: o.status, paymentStatus: o.paymentStatus, createdAt: o.createdAt,
        shipTo: { fullName: o.address.fullName, city: o.address.city, country: o.address.country }, items: own,
        subtotal: own.reduce((s, i) => s + i.lineTotal, 0),
      }];
    });
    return { items: out, total, page: page.page, pageSize: page.pageSize, totalPages: Math.max(1, Math.ceil(total / page.pageSize)) };
  }
}
