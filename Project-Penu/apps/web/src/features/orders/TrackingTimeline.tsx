import type { ShipmentDTO } from '@temo/shared';
import { Check, Package, Truck, Home, Box } from 'lucide-react';
import { cn, formatDateTime } from '../../lib/utils';

const STEPS = [
  { s: 'PENDING', label: 'Order processing', icon: Box },
  { s: 'SHIPPED', label: 'Shipped', icon: Package },
  { s: 'IN_TRANSIT', label: 'In transit', icon: Truck },
  { s: 'OUT_FOR_DELIVERY', label: 'Out for delivery', icon: Truck },
  { s: 'DELIVERED', label: 'Delivered', icon: Home },
];

export function TrackingTimeline({ shipment }: { shipment: ShipmentDTO }) {
  const idx = STEPS.findIndex((x) => x.s === shipment.status);
  if (shipment.status === 'CANCELLED') return <p className="text-[13px] text-muted">This package was cancelled.</p>;
  return (
    <div>
      <ol className="flex items-start justify-between">
        {STEPS.map((st, i) => {
          const done = i <= idx;
          const I = st.icon;
          return (
            <li key={st.s} className="relative flex flex-1 flex-col items-center text-center">
              {i > 0 && <span className={cn('absolute right-1/2 top-4 h-0.5 w-full', i <= idx ? 'bg-trust' : 'bg-[#e5e5e5]')} />}
              <span className={cn('relative z-10 grid h-8 w-8 place-items-center rounded-full', done ? 'bg-trust text-white' : 'bg-[#eee] text-[#aaa]')}>{done && i < idx ? <Check size={16} /> : <I size={16} />}</span>
              <span className={cn('mt-1 text-[11px] sm:text-[12px]', done ? 'font-semibold' : 'text-muted')}>{st.label}</span>
            </li>
          );
        })}
      </ol>
      {shipment.events.length > 0 && (
        <ul className="mt-4 space-y-3 border-l-2 border-line pl-4">
          {shipment.events.map((e, i) => (
            <li key={e.id} className="relative text-[13px]">
              <span className={cn('absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full', i === 0 ? 'bg-trust' : 'bg-[#ccc]')} />
              <div className={cn(i === 0 && 'font-semibold')}>{e.description}</div>
              <div className="text-muted">{e.location} · {formatDateTime(e.createdAt)}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
