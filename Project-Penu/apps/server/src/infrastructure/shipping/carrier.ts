import type { ShipmentStatus } from '@temo/shared';

export interface TrackingEvent { status: ShipmentStatus; description: string; location: string }

/** Port for a logistics provider. */
export interface ShippingCarrier {
  readonly name: string;
  createTrackingNumber(): string;
  firstEvent(): TrackingEvent;
  /** Next scan after `current`, or null when the parcel is delivered. */
  nextEvent(current: ShipmentStatus, destinationCity: string): TrackingEvent | null;
}

/**
 * DEMO carrier: generates realistic tracking numbers and scan events. A background
 * simulator advances parcels so tracking timelines move without a real courier API.
 */
export class MockCarrier implements ShippingCarrier {
  readonly name = 'Penu Logistics (demo)';
  createTrackingNumber(): string {
    return `TM${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 1e4).toString().padStart(4, '0')}`;
  }
  firstEvent(): TrackingEvent {
    return { status: 'SHIPPED', description: 'Seller handed the parcel to the carrier', location: 'Origin sorting center' };
  }
  nextEvent(current: ShipmentStatus, city: string): TrackingEvent | null {
    switch (current) {
      case 'SHIPPED':
        return { status: 'IN_TRANSIT', description: 'Parcel departed the regional hub and is on the way', location: 'Regional hub' };
      case 'IN_TRANSIT':
        return { status: 'OUT_FOR_DELIVERY', description: 'Out for delivery with the local courier', location: `${city} delivery station` };
      case 'OUT_FOR_DELIVERY':
        return { status: 'DELIVERED', description: 'Delivered. Thank you for shopping with Penu!', location: city };
      default:
        return null;
    }
  }
}
