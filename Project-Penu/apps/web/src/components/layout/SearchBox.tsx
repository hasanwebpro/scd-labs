import { useQuery } from '@tanstack/react-query';
import { Search, TrendingUp, Tag, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { cn, useDebounced } from '../../lib/utils';

const HOT = ['wireless earbuds', 'hoodie', 'yoga mat', 'kitchen', 'sneakers', 'phone holder'];

/** Search with debounced live suggestions (popular queries, categories, products) and keyboard navigation. */
export function SearchBox({ className, onBrand }: { className?: string; onBrand?: boolean }) {
  const [params] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const q = useDebounced(text.trim(), 200);
  const sugg = useQuery({ queryKey: ['suggest', q], queryFn: () => catalogApi.suggestions(q), enabled: q.length > 0, staleTime: 60_000 });
  const items = q ? sugg.data?.items ?? [] : HOT.map((h) => ({ type: 'query' as const, label: h, href: `/search?q=${encodeURIComponent(h)}` }));

  useEffect(() => { setText(params.get('q') ?? ''); }, [params]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (href: string) => { setOpen(false); setActive(-1); navigate(href); };
  const submit = () => { if (active >= 0 && items[active]) return go(items[active].href); if (text.trim()) go(`/search?q=${encodeURIComponent(text.trim())}`); };
  const Icon = { query: TrendingUp, category: Tag, product: ShoppingBag };

  return (
    <div ref={ref} className={cn('relative', className)}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); submit(); }} className={cn('flex h-10 items-center rounded-full border-2 bg-white pl-4', onBrand ? 'border-white' : 'border-[#222] focus-within:border-black')}>
        <input
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Search Penu"
          aria-label="Search products"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-[#777]"
        />
        <button type="submit" aria-label="Search" className="mr-[2px] grid h-8 w-8 place-items-center rounded-full bg-black text-white hover:bg-[#333]"><Search size={18} strokeWidth={2.5} /></button>
      </form>
      {open && items.length > 0 && (
        <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border border-line bg-white py-2 text-ink shadow-xl">
          {!q && <div className="px-4 pb-1 text-[12px] font-semibold text-muted">Popular searches</div>}
          {items.map((s, i) => {
            const I = Icon[s.type];
            return (
              <button key={s.type + s.label} onMouseDown={(e) => e.preventDefault()} onClick={() => go(s.href)}
                className={cn('flex w-full items-center gap-3 px-4 py-2 text-left text-[14px]', i === active ? 'bg-[#f5f5f5]' : 'hover:bg-[#f7f7f7]')}>
                <I size={15} className="shrink-0 text-muted" />
                <span className="truncate">{s.label}</span>
                {s.type === 'category' && <span className="ml-auto text-[12px] text-muted">Category</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
