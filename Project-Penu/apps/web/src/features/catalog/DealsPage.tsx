import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { catalogApi } from '../../api/endpoints';
import { Countdown, EmptyState, ErrorState } from '../../components/ui/Feedback';
import { errorMessage } from '../../lib/utils';
import { ProductCard, ProductGridSkeleton } from './ProductCard';

export default function DealsPage() {
  const q = useQuery({ queryKey: ['lightning'], queryFn: catalogApi.lightningDeals, refetchInterval: 60_000 });
  return (
    <div>
      <div className="bg-gradient-to-r from-brand-deep via-brand to-[#ffb000] py-8 text-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-4">
          <div><h1 className="flex items-center gap-2 text-[34px] font-black italic"><Zap fill="currentColor" />Lightning deals</h1><p className="opacity-90">Limited quantities at the lowest prices — when they are gone, they are gone.</p></div>
          {q.data?.endsAt && <div className="rounded-xl bg-black/20 px-4 py-3 text-[14px]">Next deal ends in <Countdown to={q.data.endsAt} className="ml-2" /></div>}
        </div>
      </div>
      <div className="container-x py-6">
        {q.isError ? <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} /> : !q.data ? <ProductGridSkeleton /> : q.data.items.length === 0 ? <EmptyState icon="zap" title="No lightning deals right now" text="New deals start every few hours. Check back soon!" /> : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-x-[18px]">
            {q.data.items.map((p) => (
              <div key={p.id}>
                <ProductCard p={p} />
                {p.flashDeal && (
                  <div className="mt-1.5 rounded-md bg-brand-soft p-1.5">
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#ffd2b3]"><div className="h-full bg-brand-deep" style={{ width: `${Math.min(100, (p.flashDeal.soldCount / p.flashDeal.quantityLimit) * 100)}%` }} /></div>
                    <div className="mt-1 flex justify-between text-[11px] text-brand-deep"><span>{p.flashDeal.quantityLimit - p.flashDeal.soldCount} left</span><Countdown to={p.flashDeal.endsAt} compact /></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
