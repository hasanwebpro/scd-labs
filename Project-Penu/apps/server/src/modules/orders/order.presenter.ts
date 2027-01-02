import type { OrderDTO, PaymentDTO, ShipmentDTO } from '@temo/shared';
import { addDays } from '../../core/clock';
import type { OrderAggregate } from './order.repository';
import { OrderStatusPolicy } from './orderStatusPolicy';

export interface OrderPresentationContext {
  sellerNames: Map<number, string>;
  productSlugs: Map<number, string>;
  reviewedItemIds: Set<number>;
  returnWindowDays: number;
  now: Date;
}

export function toOrderDTO(a: OrderAggregate, ctx: OrderPresentationContext): OrderDTO {
  const { order: o } = a;
  const shipments: ShipmentDTO[] = a.shipments.map((s) => ({
    id: s.id, orderId: s.orderId, sellerId: s.sellerId, sellerName: ctx.sellerNames.get(s.sellerId) ?? 'Seller', carrier: s.carrier,
    trackingNumber: s.trackingNumber, status: s.status, shippedAt: s.shippedAt, deliveredAt: s.deliveredAt,
    events: s.events.map((e) => ({ id: e.id, status: e.status as ShipmentDTO['status'], description: e.description, location: e.location, createdAt: e.createdAt })),
    itemIds: a.items.filter((i) => i.shipmentId === s.id).map((i) => i.id),
  }));
  const payments: PaymentDTO[] = a.payments.map((p) => ({
    id: p.id, method: p.method, status: p.kind === 'REFUND' ? `REFUND_${p.status}` : p.status, amount: p.amount, provider: p.provider,
    reference: p.reference, cardLast4: p.cardLast4, cardBrand: p.cardBrand, message: p.message, createdAt: p.createdAt,
  }));
  const deadline = o.deliveredAt ? addDays(new Date(o.deliveredAt), ctx.returnWindowDays) : null;
  const returnable = a.items.some((i) => i.quantity > i.returnedQuantity);
  const { fullName, phone, line1, line2, city, state, postalCode, country } = o.shippingAddress;
  return {
    id: o.id, orderNumber: o.orderNumber, userId: o.userId, customerName: a.customerName, status: o.status, paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod, shippingMethod: o.shippingMethod,
    items: a.items.map((i) => ({
      id: i.id, productId: i.productId, variantId: i.variantId, sellerId: i.sellerId, title: i.title, image: i.image,
      slug: ctx.productSlugs.get(i.productId) ?? String(i.productId), variantLabel: i.variantLabel, unitPrice: i.unitPrice,
      quantity: i.quantity, lineTotal: i.unitPrice * i.quantity, returnedQuantity: i.returnedQuantity, reviewed: ctx.reviewedItemIds.has(i.id),
    })),
    shipments, payments,
    address: { fullName: fullName ?? '', phone: phone ?? '', line1: line1 ?? '', line2: line2 ?? null, city: city ?? '', state: state ?? '', postalCode: postalCode ?? '', country: country ?? '' },
    itemsSubtotal: o.itemsSubtotal, productSavings: o.productSavings, couponDiscount: o.couponDiscount, couponCode: o.couponCode,
    shippingFee: o.shippingFee, tax: o.tax, total: o.total, refundedAmount: o.refundedAmount, createdAt: o.createdAt, paidAt: o.paidAt,
    deliveredAt: o.deliveredAt, cancelledAt: o.cancelledAt,
    canCancel: OrderStatusPolicy.canCancel(o.status, a.shipments.map((s) => s.status)),
    canReturn: o.status === 'DELIVERED' && !!deadline && deadline > ctx.now && returnable,
    returnDeadline: deadline?.toISOString() ?? null,
  };
}
