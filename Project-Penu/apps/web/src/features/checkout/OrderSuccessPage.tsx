import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { orderApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Feedback';
import { formatMoney } from '../../lib/utils';
import { InfiniteFeed } from '../catalog/InfiniteFeed';

export default function OrderSuccessPage() {
  const { id } = useParams();
  const { data: o } = useQuery({ queryKey: ['order', Number(id)], queryFn: () => orderApi.get(Number(id)) });
  if (!o) return <PageLoader />;
  return (
    <div className="container-x py-8">
      <div className="mx-auto max-w-xl rounded-2xl bg-trust-soft p-8 text-center">
        <CheckCircle2 size={56} className="mx-auto text-trust" />
        <h1 className="mt-3 text-[24px] font-extrabold">Thank you! Your order is placed</h1>
        <p className="mt-1 text-[#555]">Order <b>{o.orderNumber}</b> · {formatMoney(o.total)} · {o.paymentMethod === 'COD' ? 'Pay on delivery' : 'Paid'}</p>
        <p className="text-[13px] text-muted">We will notify you as soon as your items ship. Track every package from your orders page.</p>
        <div className="mt-5 flex justify-center gap-3"><Link to={`/account/orders/${o.id}`}><Button>View order</Button></Link><Link to="/"><Button variant="outline">Continue shopping</Button></Link></div>
      </div>
      <h2 className="mb-4 mt-10 text-center text-[20px] font-extrabold">You may also like</h2>
      <InfiniteFeed />
    </div>
  );
}
