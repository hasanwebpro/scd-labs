import { CartLines } from '@temo/shared';
import { describe, expect, it } from 'vitest';

describe('CartLines', () => {
  it('adds a new line and increases an existing one instead of repeating it', () => {
    const cart = CartLines.empty().add(7, 2).add(8, 1).add(7, 3);
    expect(cart.toArray()).toEqual([{ variantId: 7, quantity: 5 }, { variantId: 8, quantity: 1 }]);
  });

  it('never goes above 99 of one item', () => {
    expect(CartLines.empty().add(1, 98).add(1, 5).toArray()).toEqual([{ variantId: 1, quantity: 99 }]);
    expect(CartLines.empty().add(1, 500).toArray()).toEqual([{ variantId: 1, quantity: 99 }]);
  });

  it('rejects ids and quantities that are not positive whole numbers', () => {
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      expect(() => CartLines.empty().add(bad, 1)).toThrow(RangeError);
      expect(() => CartLines.empty().add(1, bad)).toThrow(RangeError);
    }
  });

  it('sets a quantity, and removes the line when it drops below 1', () => {
    const cart = CartLines.empty().add(1, 2).add(2, 2);
    expect(cart.setQuantity(1, 9).toArray()[0]).toEqual({ variantId: 1, quantity: 9 });
    expect(cart.setQuantity(1, 0).toArray()).toEqual([{ variantId: 2, quantity: 2 }]);
  });

  it('removes several lines and leaves the earlier value unchanged', () => {
    const before = CartLines.empty().add(1, 1).add(2, 1).add(3, 1);
    expect(before.remove([1, 3]).toArray()).toEqual([{ variantId: 2, quantity: 1 }]);
    expect(before.toArray()).toHaveLength(3);
    before.toArray()[0].quantity = 50;
    expect(before.toArray()[0].quantity).toBe(1);
  });

  it('loads stored data, keeping only valid lines and merging repeats', () => {
    const stored = [null, 'x', { variantId: 1, quantity: 2 }, { variantId: 1, quantity: 1 }, { variantId: -4, quantity: 1 }, { variantId: 2 }, { variantId: 3, quantity: 1000 }];
    expect(CartLines.fromUnknown(stored).toArray()).toEqual([{ variantId: 1, quantity: 3 }, { variantId: 3, quantity: 99 }]);
    expect(CartLines.fromUnknown({ not: 'a list' }).toArray()).toEqual([]);
  });
});
