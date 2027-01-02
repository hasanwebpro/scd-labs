export interface CartLine { variantId: number; quantity: number }

/** The most of one product option a cart may hold. */
export const MAX_CART_QUANTITY = 99;

const isPositiveInteger = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;

/**
 * Abstract data type for cart lines. Rules that always hold: one line per variant,
 * and 1 <= quantity <= 99. Values never change; every operation returns a new one.
 */
export class CartLines {
  private constructor(private readonly lines: ReadonlyMap<number, number>) {}

  static empty(): CartLines {
    return new CartLines(new Map());
  }

  /** Reads stored or untrusted data: valid lines are kept (repeats merged), the rest dropped. */
  static fromUnknown(value: unknown): CartLines {
    if (!Array.isArray(value)) return CartLines.empty();
    return value.reduce<CartLines>((cart, line: Partial<CartLine> | null) => (
      isPositiveInteger(line?.variantId) && isPositiveInteger(line?.quantity) ? cart.add(line.variantId, line.quantity) : cart
    ), CartLines.empty());
  }

  add(variantId: number, quantity: number): CartLines {
    if (!isPositiveInteger(variantId) || !isPositiveInteger(quantity)) {
      throw new RangeError('variantId and quantity must be positive whole numbers');
    }
    return this.withLine(variantId, (this.lines.get(variantId) ?? 0) + quantity);
  }

  /** A quantity below 1 removes the line. */
  setQuantity(variantId: number, quantity: number): CartLines {
    if (!this.lines.has(variantId)) return this;
    return quantity < 1 ? this.remove([variantId]) : this.withLine(variantId, Math.trunc(quantity));
  }

  remove(variantIds: number[]): CartLines {
    return new CartLines(new Map([...this.lines].filter(([id]) => !variantIds.includes(id))));
  }

  /** A copy, so callers cannot break the rules from outside. */
  toArray(): CartLine[] {
    return [...this.lines].map(([variantId, quantity]) => ({ variantId, quantity }));
  }

  private withLine(variantId: number, quantity: number): CartLines {
    return new CartLines(new Map(this.lines).set(variantId, Math.min(MAX_CART_QUANTITY, quantity)));
  }
}
