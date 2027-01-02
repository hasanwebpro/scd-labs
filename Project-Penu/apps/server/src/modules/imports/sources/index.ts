import type { StoreClient } from '../storeClient';
import { STORES } from '../stores';
import { DarazSource } from './darazSource';
import { PageSource } from './pageSource';
import type { ProductSource } from './productSource';
import { ShopifySource } from './shopifySource';

export const createSources = (client: StoreClient): ReadonlyMap<string, ProductSource> => new Map(STORES.map((s) => [s.key,
  s.kind === 'daraz' ? new DarazSource(client) : s.kind === 'shopify' ? new ShopifySource(s, client) : new PageSource(s, client)]));
