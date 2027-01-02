import { Glyph } from './Glyph';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn, useCountdown } from '../../lib/utils';

export const Spinner = ({ className }: { className?: string }) => (
  <svg className={cn('animate-spin', className ?? 'h-6 w-6')} viewBox="0 0 24 24" fill="none" aria-label="Loading">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

export const PageLoader = () => <div className="flex min-h-[40vh] items-center justify-center text-brand"><Spinner className="h-8 w-8" /></div>;

export const EmptyState = ({ icon = 'shopping-bag', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
    <div className="text-5xl"><Glyph name={icon} /></div>
    <div className="text-[16px] font-semibold">{title}</div>
    {text && <p className="max-w-sm text-muted">{text}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div className="flex flex-col items-center gap-3 py-16 text-center">
    <div className="text-4xl text-muted"><Glyph name="frown" /></div>
    <p className="text-muted">{message}</p>
    {onRetry && <button className="font-semibold text-brand underline" onClick={onRetry}>Try again</button>}
  </div>
);

export function Stars({ value, size = 12, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center', className)} aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star className="absolute inset-0 text-[#d9d9d9]" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="text-ink" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function Countdown({ to, className, compact }: { to: string | null | undefined; className?: string; compact?: boolean }) {
  const c = useCountdown(to);
  if (!to) return null;
  const box = 'inline-flex min-w-[24px] justify-center rounded bg-ink px-1 py-[1px] text-[12px] font-bold text-white tabular-nums';
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {c.days > 0 && <span className={box}>{c.days}d</span>}
      <span className={box}>{c.hh}</span>:<span className={box}>{c.mm}</span>{!compact && <>:<span className={box}>{c.ss}</span></>}
    </span>
  );
}

export const Badge = ({ children, tone = 'gray', className }: { children: ReactNode; tone?: 'gray' | 'orange' | 'green' | 'red' | 'blue' | 'yellow'; className?: string }) => {
  const tones = {
    gray: 'bg-[#f2f2f2] text-[#555]', orange: 'bg-brand-soft text-brand', green: 'bg-trust-soft text-trust',
    red: 'bg-[#fdecec] text-danger', blue: 'bg-[#eaf2ff] text-[#2b59c3]', yellow: 'bg-[#fff7d6] text-[#9a6b00]',
  };
  return <span className={cn('inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold', tones[tone], className)}>{children}</span>;
};

const STATUS_TONE: Record<string, 'gray' | 'orange' | 'green' | 'red' | 'blue' | 'yellow'> = {
  PENDING_PAYMENT: 'yellow', AWAITING_SHIPMENT: 'blue', SHIPPED: 'orange', IN_TRANSIT: 'orange', OUT_FOR_DELIVERY: 'orange', DELIVERED: 'green',
  CANCELLED: 'gray', REFUNDED: 'gray', PAID: 'green', UNPAID: 'yellow', FAILED: 'red', COD_PENDING: 'yellow', PARTIALLY_REFUNDED: 'blue',
  ACTIVE: 'green', PENDING: 'yellow', SUSPENDED: 'red', REJECTED: 'red', BANNED: 'red', INACTIVE: 'gray', DRAFT: 'gray',
  REQUESTED: 'yellow', APPROVED: 'blue', OPEN: 'orange', AWAITING_CUSTOMER: 'blue', RESOLVED: 'green', CLOSED: 'gray',
};
export const StatusBadge = ({ status }: { status: string }) => <Badge tone={STATUS_TONE[status] ?? 'gray'}>{status.replace(/_/g, ' ')}</Badge>;

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2);
  return (
    <nav className="mt-6 flex items-center justify-center gap-1" aria-label="Pagination">
      <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#f2f2f2] disabled:opacity-30" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center">
          {i > 0 && pages[i - 1] !== p - 1 && <span className="px-1 text-muted">…</span>}
          <button onClick={() => onChange(p)} className={cn('h-9 min-w-9 rounded-full px-3 font-semibold', p === page ? 'bg-ink text-white' : 'hover:bg-[#f2f2f2]')}>{p}</button>
        </span>
      ))}
      <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#f2f2f2] disabled:opacity-30" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
    </nav>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('no-scrollbar flex gap-1 overflow-x-auto border-b border-line', className)} role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cn('relative shrink-0 px-4 py-3 text-[14px] font-medium whitespace-nowrap', value === t.value ? 'text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-full after:bg-ink' : 'text-muted hover:text-ink')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton rounded-lg', className)} />;
