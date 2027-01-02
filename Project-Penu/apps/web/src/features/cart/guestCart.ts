/** Guest cart persisted in localStorage until the shopper signs in (then merged server-side). */
import { CartLines, type CartLine } from '@temo/shared';

const KEY = 'temo.guestCart.v1';
export type GuestLine = CartLine;

/** Stored data may be old or edited by hand, so it is always rebuilt through CartLines. */
function load(): CartLines {
  try { return CartLines.fromUnknown(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return CartLines.empty(); }
}

function save(lines: CartLines) {
  localStorage.setItem(KEY, JSON.stringify(lines.toArray()));
  window.dispatchEvent(new Event('guestcart'));
}

export const guestCart = {
  read: (): GuestLine[] => load().toArray(),
  add: (variantId: number, quantity: number) => save(load().add(variantId, quantity)),
  set: (variantId: number, quantity: number) => save(load().setQuantity(variantId, quantity)),
  remove: (variantIds: number[]) => save(load().remove(variantIds)),
  clear() { localStorage.removeItem(KEY); window.dispatchEvent(new Event('guestcart')); },
};
