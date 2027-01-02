/** Reads pages and pictures from the stores we import from, and from nowhere else. */
import { AppError } from '../../core/errors';
import { isImageHost, storeForHost } from './stores';

export class StoreUnavailableError extends AppError {
  constructor(store: string, why: string) { super(502, 'STORE_UNAVAILABLE', `${store} could not be read: ${why}`); }
}

export interface StoreClient { get(url: string): Promise<string> }
export interface ImageFetcher { /** The picture's bytes, or null when it cannot be copied. */ fetch(url: string): Promise<Buffer | null> }

const TIMEOUT_MS = 10_000;
const MAX_PAGE_BYTES = 5_000_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 4;
// Says honestly what is asking. PKR cookies: Shopify otherwise converts prices for visitors outside Pakistan.
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; PenuImporter/1.0; university project)', Accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-PK,en;q=0.9', Cookie: 'cart_currency=PKR; localization=PK',
};

/** Reads a response, giving up as soon as it grows past the limit. */
async function readLimited(res: Response, limit: number): Promise<Buffer | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.body ?? []) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Follows redirects by hand so that every address on the way is checked first. */
async function request(address: string, allowed: (url: URL) => boolean, headers: Record<string, string>): Promise<Response | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(address);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    if (url.protocol !== 'https:' || url.port || !allowed(url)) return null;
    const res = await fetch(url, { headers, redirect: 'manual', signal });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!next) return res;
    await res.body?.cancel();
    url = new URL(next, url);
  }
  return null;
}

export class HttpStoreClient implements StoreClient {
  async get(address: string): Promise<string> {
    const store = storeForHost(new URL(address).hostname)?.name ?? 'The store';
    try {
      const res = await request(address, (url) => !!storeForHost(url.hostname), HEADERS);
      if (!res) throw new StoreUnavailableError(store, 'it sent us to an address outside the store');
      if (!res.ok) throw new StoreUnavailableError(store, `it refused the request (${res.status})`);
      const body = await readLimited(res, MAX_PAGE_BYTES);
      if (!body) throw new StoreUnavailableError(store, 'the page is too large');
      return body.toString('utf8');
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new StoreUnavailableError(store, 'it did not answer. Check the internet connection');
    }
  }
}

export class HttpImageFetcher implements ImageFetcher {
  async fetch(address: string): Promise<Buffer | null> {
    try {
      const res = await request(address, (url) => isImageHost(url.hostname), { 'User-Agent': HEADERS['User-Agent'], Accept: 'image/jpeg,image/png,image/webp' });
      return res?.ok ? await readLimited(res, MAX_IMAGE_BYTES) : null;
    } catch { return null; }
  }
}
