import fs from 'node:fs';
import path from 'node:path';
import { productSvg } from './productArt';

/** Raise when the artwork changes: browsers keep pictures for days under the same address. */
const ART_VERSION = 2;

/** Pictures for a seeded product: its stored photo (see public/photos/SOURCES.md), else drawn artwork. */
export function productImages(rootDir: string, slug: string, emoji: string, seed: number): string[] {
  if (fs.existsSync(path.join(rootDir, 'public', 'photos', `${slug}.jpg`))) return [`/static/photos/${slug}.jpg`];
  const artDir = path.join(rootDir, 'public', 'products');
  fs.mkdirSync(artDir, { recursive: true });
  return Array.from({ length: 4 }, (_, angle) => {
    fs.writeFileSync(path.join(artDir, `${slug}-${angle + 1}.svg`), productSvg(emoji, seed, angle));
    return `/static/products/${slug}-${angle + 1}.svg?v=${ART_VERSION}`;
  });
}
