import { clsx, type ClassValue } from 'clsx';
import { useEffect, useState } from 'react';
export { formatMoney, formatRupees, formatSold, discountPercent } from '@temo/shared';

export const cn = (...c: ClassValue[]) => clsx(c);

export const dollarsToCents = (v: string | number) => Math.round(Number(v) * 100);
export const centsToDollars = (c: number | null | undefined) => (c === null || c === undefined ? '' : (c / 100).toFixed(2));

export const formatDate = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  iso ? new Date(iso).toLocaleDateString('en-US', opts) : '—';
export const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
export const titleCase = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Live countdown to an ISO timestamp; returns zero-padded parts. */
export function useCountdown(target: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = target ? Math.max(0, new Date(target).getTime() - now) : 0;
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { done: ms === 0, days: Math.floor(s / 86400), hh: pad(Math.floor((s % 86400) / 3600)), mm: pad(Math.floor((s % 3600) / 60)), ss: pad(s % 60) };
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
