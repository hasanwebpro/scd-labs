/** Presentation helpers shared by server-rendered emails/logs and the web client. */
export const formatMoney = (cents: number, currency = 'USD'): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);

export const discountPercent = (price: number, compareAt?: number | null): number =>
  compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

export const formatSold = (n: number): string => {
  if (n >= 100_000) return `${Math.floor(n / 1000)}K+`;
  if (n >= 10_000) return `${(n / 1000).toFixed(0)}K+`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K+`;
  return String(n);
};

export const slugify = (s: string): string =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 80);

/** Prices in Pakistani stores are whole rupees. */
export const formatRupees = (rupees: number): string => `Rs ${Math.round(rupees).toLocaleString('en-US')}`;

/** Where to go after signing in. Anything that is not an address inside this site becomes the home page. */
export const safeLocalPath = (next: string | null | undefined): string =>
  next && /^\/(?![/\\])[^\s\\\u0000-\u001f]*$/.test(next) ? next : '/';

/** Price in rupees plus a markup, in cents. Rounded up so a sale never loses money to rounding. */
export const sellingPriceCents = (rupees: number, markupPercent: number, pkrPerUsd: number): number =>
  Math.max(1, Math.ceil(Number(((rupees * (100 + markupPercent)) / pkrPerUsd).toFixed(6))));
