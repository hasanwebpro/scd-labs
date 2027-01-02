/** Reads a price in rupees from "Rs. 2,800", "1499.0", 990 and so on. Null when there is no usable price. */
export function readRupees(value: unknown): number | null {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value : '';
  const found = /(?<![\d-])\d[\d,]*(?:\.\d+)?/.exec(text);
  const amount = found ? Math.round(Number(found[0].replace(/,/g, ''))) : 0;
  return amount > 0 ? amount : null;
}

export { sellingPriceCents } from '@temo/shared';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', bull: '•' };
const decode = (s: string) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
  const code = dec ? Number(dec) : hex ? Number.parseInt(hex, 16) : 0;
  if (code) return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  return ENTITIES[String(name).toLowerCase()] ?? all;
});
const stripTags = (s: string) => s.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<(?:br|\/(?:p|li|div|h\d|tr))\b[^>]*>/gi, '\n').replace(/<\/?[a-z!][^>]*>/gi, '');

/** Store descriptions are HTML; ours are plain text. */
export const plainText = (html: unknown, max = 3000): string => {
  const text = stripTags(decode(stripTags(String(html ?? '')))); // twice, for tags written as entities
  return text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, max);
};

/** "//host/x.jpg" and "http://" become https; anything else that is not a web address is dropped. */
export const httpsUrl = (value: unknown): string | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const url = value.trim().replace(/^\/\//, 'https://').replace(/^http:\/\//i, 'https://');
  return /^https:\/\//i.test(url) && url.length <= 500 ? url : null;
};
export const pictures = (values: unknown[]): string[] => [...new Set(values.map(httpsUrl).filter((u): u is string => !!u))].slice(0, 6);
