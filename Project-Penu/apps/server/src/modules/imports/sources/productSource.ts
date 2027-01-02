import type { ExternalProductDTO } from '@temo/shared';
import { StoreUnavailableError } from '../storeClient';

export type ExternalProduct = Omit<ExternalProductDTO, 'sourceName' | 'importedProductId'>;
export interface SourcePage { items: ExternalProduct[]; hasMore: boolean }

/** Port for a store we can import from. Each kind of store has one adapter. */
export interface ProductSource {
  /** Missing when a store can only be read one product link at a time. */
  search?(query: string, page: number): Promise<SourcePage>;
  product(url: URL): Promise<ExternalProduct>;
}

export function parseJson(body: string, store: string): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  try { return JSON.parse(body); } catch { throw new StoreUnavailableError(store, 'it did not send product data'); }
}

/** The JSON object that follows `marker` in a page's script, found by matching braces outside strings. */
export function embeddedJson(html: string, marker: RegExp): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  const at = marker.exec(html);
  if (!at) return null;
  const start = html.indexOf('{', at.index + at[0].length - 1);
  let depth = 0;
  let quoted = false;
  for (let i = start; start >= 0 && i < html.length; i++) {
    const c = html[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try { return JSON.parse(html.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}

export const numberOrNull = (v: unknown): number | null => { const n = Number(v); return v !== '' && v !== null && Number.isFinite(n) && n > 0 ? n : null; };
/** A crossed-out price only counts when it is higher than the price asked. */
export const higher = (original: number | null, price: number): number | null => (original && original > price ? original : null);
