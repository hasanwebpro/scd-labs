/** Drawn product pictures and icons use line drawings, never emoji characters. */
import { glyphFor } from '@temo/shared';
import { describe, expect, it } from 'vitest';
import { PRODUCTS, CATEGORIES } from '../src/db/seed/catalogData';
import { productSvg } from '../src/db/seed/productArt';

const bag = glyphFor('shopping-bag');

describe('drawn artwork', () => {
  it('contains no emoji text', () => {
    const svg = productSvg('shirt', 3, 1);
    expect(svg).not.toContain('<text');
    expect(svg).toContain('<path');
  });

  it('has its own icon for every product and category', () => {
    const keys = [...Object.values(PRODUCTS).flat().map((p) => p.emoji), ...CATEGORIES.flatMap((c) => [c.icon, ...(c.children ?? []).map((ch) => ch.icon)])];
    const missing = [...new Set(keys)].filter((k) => !['shopping-bag', 'shopping-bag', 'shopping-bag', 'shopping-bag'].includes(k.replace('\uFE0F', '')) && glyphFor(k) === bag);
    expect(missing).toEqual([]);
  });
});
