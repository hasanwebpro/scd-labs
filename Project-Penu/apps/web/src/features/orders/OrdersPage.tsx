import type { OrderDTO } from '@temo/shared';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { orderApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, PageLoader, Pagination, StatusBadge, Tabs } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Form';
import { errorMessage, formatDate, formatMoney } from '../../lib/utils';
import { PayModal } from './OrderActions';

const TABS = [
  { value: '', label: 'All orders' }, { value: 'unpaid', label: 'Unpaid' }, { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' }, { value: 'delivered', label: 'Delivered' }, { value: 'cancelled', label: 'Cancelled & refunded' },
];
const statusText: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting payment', AWAITING_SHIPMENT: 'Processing — preparing to ship', SHIPPED: 'Shipped — on the way', DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled', REFUNDED: 'Refunded',
};

function OrderCard({ o }: { o: OrderDTO }) {
  const [paying, setPaying] = useState(false);
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#fafafa] px-4 py-2.5 text-[13px]">
        <div className="flex flex-wrap items-center gap-3"><StatusBadge status={o.status} /><span className="font-semibold">{statusText[o.status]}</span></div>
        <div className="text-muted">Order {o.orderNumber} · {formatDate(o.createdAt)}</div>
      </div>
      <Link to={`/account/orders/${o.id}`} className="no-scrollbar flex gap-2 overflow-x-auto p-4">
        {o.items.map((i) => <img key={i.id} src={i.image} alt={i.title} title={i.title} className="h-20 w-20 shrink-0 rounded-lg object-cover" />)}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
        <div className="text-[14px]">{o.items.reduce((n, i) => n + i.quantity, 0)} items · Total <b>{formatMoney(o.total)}</b>{o.refundedAmount > 0 && <span className="ml-2 text-[12px] text-trust">Refunded {formatMoney(o.refundedAmount)}</span>}</div>
        <div className="flex gap-2">
          {o.status === 'PENDING_PAYMENT' && <Button size="sm" onClick={() => setPaying(true)}>Pay now</Button>}
          {o.status === 'SHIPPED' && <Link to={`/account/orders/${o.id}`}><Button size="sm" variant="dark">Track</Button></Link>}
          {o.status === 'DELIVERED' && o.items.some((i) => !i.reviewed) && <Link to={`/account/orders/${o.id}`}><Button size="sm" variant="secondary">Leave a review</Button></Link>}
          <Link to={`/account/orders/${o.id}`}><Button size="sm" variant="outline">Order details</Button></Link>
        </div>
      </div>
      {paying && <PayModal order={o} onClose={() => setPaying(false)} />}
    </div>
  );
}

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? '';
  const page = Number(params.get('page') ?? 1);
  const [text, setText] = useState(params.get('q') ?? '');
  const q = params.get('q') ?? undefined;
  const res = useQuery({ queryKey: ['orders', tab, q, page], queryFn: () => orderApi.list({ tab: tab || undefined, q, page }) });
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-extrabold">Your orders</h1>
        <form className="flex w-full max-w-xs gap-2" onSubmit={(e) => { e.preventDefault(); setParams(text ? { tab, q: text } : { tab }); }}>
          <Input aria-label="Search your orders" value={text} onChange={(e) => setText(e.target.value)} placeholder="Item name or order number" />
          <Button type="submit" variant="dark" aria-label="Search orders"><Search size={16} /></Button>
        </form>
      </div>
      <Tabs tabs={TABS} value={tab} onChange={(v) => setParams(v ? { tab: v } : {})} className="mb-4" />
      {res.isError ? <ErrorState message={errorMessage(res.error)} /> : !res.data ? <PageLoader /> : res.data.items.length === 0 ? (
        <EmptyState icon="package" title="No orders here yet" text="When you place an order it will appear here." action={<Link to="/"><Button>Start shopping</Button></Link>} />
      ) : (
        <div className="space-y-4">
          {res.data.items.map((o) => <OrderCard key={o.id} o={o} />)}
          <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={(p) => setParams({ ...(tab ? { tab } : {}), page: String(p) })} />
        </div>
      )}
    </div>
  );
}
