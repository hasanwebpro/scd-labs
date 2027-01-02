import type { ExternalProduct } from './sources/productSource';

/**
 * Invented items for demos without internet, or when a store refuses us. They are marked as samples
 * everywhere they appear, and use the project's own free photos.
 */
const ITEMS: [title: string, words: string, photo: string, price: number, original: number | null][] = [
  ['Over-Ear Wireless Headphones, 40 Hour Battery', 'headphones headset audio bluetooth', 'over-ear-wireless-headphones-foldable-noise-isolating-headset-40h-play', 4299, 6500],
  ['Wireless Earbuds With Charging Case', 'earbuds airpods audio bluetooth', 'wireless-earbuds-bluetooth-53-touch-control-in-ear-headphones-with-cha', 2499, 3999],
  ['Portable Bluetooth Speaker, Waterproof', 'speaker audio bluetooth', 'portable-bluetooth-speaker-waterproof-mini-speaker-with-deep-bass-rgb-', 3150, null],
  ['Slim Power Bank 10000mAh', 'power bank charger mobile phone', '10000mah-slim-power-bank-20w-fast-charge-portable-charger-with-led-dis', 3499, 4999],
  ['Smart Fitness Watch, Heart Rate and Sleep', 'watch smartwatch fitness', 'smart-fitness-watch-heart-rate-sleep-tracker-waterproof-activity-band', 5200, 7999],
  ['Slim Quartz Wrist Watch With Mesh Band', 'watch men women', 'minimalist-quartz-watch-ultra-thin-mesh-band-wristwatch', 2799, null],
  ['Compact Mechanical Gaming Keyboard', 'keyboard gaming computer laptop', 'rgb-mechanical-gaming-keyboard-compact-68-keys-hot-swappable', 7450, 9500],
  ['Silent Wireless Mouse', 'mouse computer laptop', 'wireless-ergonomic-mouse-rechargeable-silent-click-24g-mouse', 1650, null],
  ['Travel Backpack for 15.6 Inch Laptop', 'bag backpack laptop school', 'large-capacity-travel-backpack-water-resistant-156-laptop-bag-with-usb', 3890, 5200],
  ['Insulated Steel Water Bottle, 1 Litre', 'bottle flask kitchen kettle', 'stainless-steel-insulated-water-bottle-32oz-leak-proof-vacuum-flask', 1899, 2600],
  ['Vegetable Chopper With Container', 'kitchen chopper cutter', 'multifunctional-vegetable-chopper-12-in-1-mandoline-slicer-with-contai', 2250, 3200],
  ['Digital Kitchen Scale, 5 kg', 'kitchen scale kettle', 'digital-kitchen-food-scale-5kg-precision-baking-scale-with-tare-functi', 1450, null],
  ['Men’s Casual Oxford Shirt', 'shirt men clothes', 'mens-casual-button-down-oxford-shirt-long-sleeve-regular-fit', 2690, 3490],
  ['Women’s Shoulder Bag', 'bag women handbag purse', 'womens-crossbody-bag-mini-vegan-leather-shoulder-purse', 2990, 4500],
  ['Lace-Up Canvas Sneakers', 'shoes sneakers men', 'mens-casual-canvas-low-top-sneakers-classic-lace-up-skate-shoes', 3299, null],
  ['Match Football, Size 5', 'football soccer sports cricket', 'official-size-soccer-ball-size-5-match-training-football', 1990, 2500],
];

const PREFIX = 'sample-';
export const isSampleId = (externalId: string): boolean => externalId.startsWith(PREFIX);

/** Matching samples, or all of them when nothing matches. */
export function sampleProducts(store: { key: string; host: string }, query: string): ExternalProduct[] {
  const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2).map((w) => w.replace(/s$/, ''));
  const all = ITEMS.map(([title, keys, photo, price, original], i) => ({
    match: words.some((w) => `${title} ${keys}`.toLowerCase().includes(w)),
    item: {
      source: store.key, externalId: `${PREFIX}${i + 1}`, title, url: `https://${store.host}/`, images: [`/static/photos/${photo}.jpg`], pricePkr: price, originalPricePkr: original,
      rating: null, reviewCount: null, sellerName: 'Sample seller', description: `${title}.\nSample item for demonstrating the import when the store cannot be reached.`, inStock: true, isSample: true,
    },
  }));
  const matching = all.filter((s) => s.match);
  return (matching.length ? matching : all).map((s) => s.item);
}
