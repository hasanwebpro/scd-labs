/* eslint-disable no-console */
/** Tries one search in every searchable store and reports what this network gets back. */
import { createSources } from './sources';
import { HttpStoreClient } from './storeClient';
import { STORES } from './stores';

const word = process.argv[2] ?? 'shirt';
const sources = createSources(new HttpStoreClient());
for (const store of STORES) {
  const search = sources.get(store.key)!.search;
  if (!search) { console.log(`- ${store.name}: links only, paste a product link to try it`); continue; }
  try {
    const { items } = await search.call(sources.get(store.key), word, 1);
    console.log(items.length ? `✓ ${store.name}: ${items.length} items, first "${items[0].title.slice(0, 50)}" at Rs ${items[0].pricePkr}` : `? ${store.name}: answered, but nothing matches "${word}"`);
  } catch (err) { console.log(`✕ ${store.name}: ${err instanceof Error ? err.message : String(err)}`); }
}
