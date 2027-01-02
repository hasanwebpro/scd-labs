import type { NotificationDTO, NotificationType } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeDollarSign, MessageCircleMore, Package, Store, Tag, TrendingDown, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, PageLoader, Pagination } from '../../components/ui/Feedback';
import { cn, errorMessage, formatDateTime } from '../../lib/utils';

const ICONS: Record<NotificationType, LucideIcon> = { ORDER: Package, REFUND: BadgeDollarSign, SUPPORT: MessageCircleMore, PRICE_DROP: TrendingDown, NEW_ITEM: Tag, SELLER: Store };

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const res = useQuery({ queryKey: ['notifications', page], queryFn: () => notificationApi.list(page), staleTime: 0 });
  const read = useMutation({
    mutationFn: (ids?: number[]) => notificationApi.markRead(ids),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['notifications-unread'] }); },
  });
  const open = (n: NotificationDTO) => { if (!n.read) read.mutate([n.id]); if (n.link) navigate(n.link); };

  if (res.isError) return <ErrorState message={errorMessage(res.error)} onRetry={() => res.refetch()} />;
  if (!res.data) return <PageLoader />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[20px] font-extrabold">Notifications</h1>
        {res.data.items.some((n) => !n.read) && <Button size="sm" variant="outline" loading={read.isPending} onClick={() => read.mutate(undefined)}>Mark all as read</Button>}
      </div>
      {res.data.items.length === 0 ? <EmptyState icon="bell" title="Nothing new yet" text="Order updates, refunds, support replies, price drops on your wishlist and new items from stores you follow appear here." /> : (
        <ul className="card divide-y divide-line overflow-hidden">
          {res.data.items.map((n) => {
            const Icon = ICONS[n.type];
            return (
              <li key={n.id}>
                <button onClick={() => open(n)} className={cn('flex w-full gap-3 p-4 text-left hover:bg-[#fafafa]', !n.read && 'bg-brand-soft')}>
                  <Icon size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                  <span className="min-w-0 flex-1"><span className={cn('block', !n.read && 'font-bold')}>{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</span><span className="block text-[13px] text-[#555]">{n.body}</span><span className="mt-1 block text-[12px] text-muted">{formatDateTime(n.createdAt)}</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={res.data.page} totalPages={res.data.totalPages} onChange={setPage} />
    </div>
  );
}
