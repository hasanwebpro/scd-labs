import type { ProductDetailDTO } from '@temo/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BadgeCheck, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { reviewApi } from '../../api/endpoints';
import { EmptyState, Pagination, Stars } from '../../components/ui/Feedback';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatDate } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';

export function ReviewsSection({ product }: { product: ProductDetailDTO }) {
  const [rating, setRating] = useState<number | undefined>();
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [helped, setHelped] = useState<Set<number>>(new Set());
  const { user } = useAuth();
  const toast = useToast();
  const q = useQuery({ queryKey: ['reviews', product.id, rating, sort, page], queryFn: () => reviewApi.list(product.id, { rating, sort, page }), placeholderData: (p) => p });
  const helpful = useMutation({ mutationFn: reviewApi.helpful, onSuccess: (_d, id) => setHelped((s) => new Set(s).add(id)), onError: (e) => toast(errorMessage(e), 'error') });
  const total = Object.values(product.ratingBreakdown).reduce((a, b) => a + b, 0);

  return (
    <section id="reviews">
      <h2 className="mb-4 text-[20px] font-extrabold">{product.reviewCount.toLocaleString()} reviews <span className="text-[14px] font-normal text-trust">· All from verified purchases</span></h2>
      <div className="grid gap-6 md:grid-cols-[260px_1fr]">
        <div className="card h-fit p-4">
          <div className="flex items-end gap-2"><span className="text-[40px] font-black leading-none">{product.rating.toFixed(1)}</span><Stars value={product.rating} size={18} className="mb-1" /></div>
          <div className="mt-3 space-y-1.5">
            {[5, 4, 3, 2, 1].map((r) => {
              const n = product.ratingBreakdown[r] ?? 0;
              return (
                <button key={r} onClick={() => { setRating(rating === r ? undefined : r); setPage(1); }} className={cn('flex w-full items-center gap-2 text-[13px]', rating === r && 'font-bold')}>
                  <span className="w-8">{r} ★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#eee]"><span className="block h-full rounded-full bg-ink" style={{ width: total ? `${(n / total) * 100}%` : 0 }} /></span>
                  <span className="w-8 text-right text-muted">{n}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            {[['recent', 'Most recent'], ['helpful', 'Most helpful']].map(([v, l]) => (
              <button key={v} onClick={() => { setSort(v); setPage(1); }} className={cn('rounded-full border px-3 py-1 text-[13px]', sort === v ? 'border-ink bg-ink text-white' : 'border-[#d9d9d9]')}>{l}</button>
            ))}
            {rating && <button onClick={() => setRating(undefined)} className="rounded-full bg-brand-soft px-3 py-1 text-[13px] text-brand">{rating} stars ✕</button>}
          </div>
          {q.data && q.data.items.length === 0 ? <EmptyState icon="message-circle" title="No reviews yet" text="Reviews appear after delivered orders." /> : (
            <ul className="divide-y divide-line">
              {q.data?.items.map((r) => (
                <li key={r.id} className="py-4">
                  <div className="flex items-center gap-2 text-[13px]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#eee] font-bold">{r.userName[0]}</span><span className="font-semibold">{r.userName}</span><span className="text-muted">{formatDate(r.createdAt)}</span></div>
                  <div className="mt-1 flex items-center gap-2"><Stars value={r.rating} size={13} />{r.verified && <span className="flex items-center gap-0.5 text-[12px] text-trust"><BadgeCheck size={13} />Verified purchase</span>}</div>
                  {r.variantLabel && r.variantLabel !== 'Default' && <div className="mt-1 text-[12px] text-muted">Purchased: {r.variantLabel}</div>}
                  <p className="mt-1.5 text-[14px] leading-relaxed">{r.body}</p>
                  <button disabled={!user || helped.has(r.id)} onClick={() => helpful.mutate(r.id)} className="mt-2 flex items-center gap-1 text-[12px] text-muted hover:text-ink disabled:hover:text-muted" title={user ? 'Mark as helpful' : 'Sign in to vote'}>
                    <ThumbsUp size={13} /> Helpful ({r.helpfulCount + (helped.has(r.id) ? 1 : 0)})
                  </button>
                </li>
              ))}
            </ul>
          )}
          {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />}
        </div>
      </div>
    </section>
  );
}
