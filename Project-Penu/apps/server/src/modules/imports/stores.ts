/** The Pakistani stores Penu can import from. To add one, add a line here. */
export interface StoreInfo {
  key: string;
  name: string;
  host: string;
  /** daraz: search and links. shopify: search and links. page: links only, using the product data the page publishes. */
  kind: 'daraz' | 'shopify' | 'page';
}

export const STORES: readonly StoreInfo[] = [
  { key: 'daraz', name: 'Daraz.pk', host: 'daraz.pk', kind: 'daraz' },
  { key: 'outfitters', name: 'Outfitters', host: 'outfitters.com.pk', kind: 'shopify' },
  { key: 'mistore', name: 'Mi Store Pakistan', host: 'mistore.pk', kind: 'shopify' },
  { key: 'bonanza', name: 'Bonanza Satrangi', host: 'bonanzasatrangi.com', kind: 'shopify' },
  { key: 'zero', name: 'Zero Lifestyle', host: 'zerolifestyle.co', kind: 'shopify' },
  { key: 'priceoye', name: 'PriceOye', host: 'priceoye.pk', kind: 'page' },
  { key: 'telemart', name: 'Telemart', host: 'telemart.pk', kind: 'page' },
  { key: 'ishopping', name: 'iShopping.pk', host: 'ishopping.pk', kind: 'page' },
];

const IMAGE_HOSTS = ['slatic.net', 'alicdn.com', 'cdn.shopify.com'];
const within = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export const storeForHost = (host: string): StoreInfo | undefined => STORES.find((s) => within(host.toLowerCase(), s.host));
export const isImageHost = (host: string): boolean => !!storeForHost(host) || IMAGE_HOSTS.some((d) => within(host.toLowerCase(), d));
