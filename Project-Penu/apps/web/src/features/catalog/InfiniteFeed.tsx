import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { catalogApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Feedback';
import { ProductGrid, ProductGridSkeleton } from './ProductCard';

/** Personalised, endlessly scrolling product feed (IntersectionObserver + paged API). */
export function InfiniteFeed({ category }: { category?: string }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const q = useInfiniteQuery({
    queryKey: ['feed', category ?? 'all'],
    queryFn: ({ pageParam }) => catalogApi.feed({ category, page: pageParam, pageSize: 24 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [q.hasNextPage, q.isFetchingNextPage, q]);

  if (q.isLoading) return <ProductGridSkeleton />;
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <>
      <ProductGrid items={items} />
      <div ref={sentinel} className="flex justify-center py-8">
        {q.isFetchingNextPage ? <Spinner className="h-6 w-6 text-brand" /> : q.hasNextPage ? <Button variant="outline" onClick={() => q.fetchNextPage()}>See more</Button> : items.length > 0 && <span className="text-muted">You have seen it all </span>}
      </div>
    </>
  );
}
