import type { ReactNode } from 'react';
import { formatMoney } from '../../lib/utils';

/** Dependency-free SVG bar chart for dashboard sales trends. */
export function SalesChart({ data }: { data: { date: string; revenue: number; orders: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const w = 640, h = 200, pad = 28;
  const bw = (w - pad * 2) / data.length;
  return (
    <svg viewBox={`0 0 ${w} ${h + 30}`} className="w-full" role="img" aria-label="Revenue by day">
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={pad} x2={w - pad} y1={h - (h - 20) * t} y2={h - (h - 20) * t} stroke="#eee" />
          <text x={2} y={h - (h - 20) * t + 4} fontSize="10" fill="#999">{t === 0 ? '0' : formatMoney(Math.round(max * t)).replace('.00', '')}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const bh = ((h - 20) * d.revenue) / max;
        return (
          <g key={d.date}>
            <rect x={pad + i * bw + 3} y={h - bh} width={bw - 6} height={Math.max(bh, d.revenue ? 2 : 0)} rx="3" fill="#f26a1b">
              <title>{`${d.date}: ${formatMoney(d.revenue)} · ${d.orders} orders`}</title>
            </rect>
            {i % 2 === 0 && <text x={pad + i * bw + bw / 2} y={h + 16} fontSize="10" fill="#999" textAnchor="middle">{d.date.slice(5)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export const StatCard = ({ label, value, hint, icon }: { label: string; value: string | number; hint?: string; icon?: ReactNode }) => (
  <div className="card p-4">
    <div className="flex items-center justify-between text-[13px] text-muted">{label}<span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-xl text-brand">{icon}</span></div>
    <div className="mt-1 text-[24px] font-bold tabular-nums">{value}</div>
    {hint && <div className="text-[12px] text-muted">{hint}</div>}
  </div>
);
