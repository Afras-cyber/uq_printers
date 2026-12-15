import { z } from "zod";

/** A cart line holds only the product and quantity; prices always come from the server. */
export type CartItem = { productId: string; qty: number };

export const cartItemsSchema = z.array(
  z.object({ productId: z.uuid(), qty: z.number().int().min(1).max(99) }),
);

/** Stored data that fails validation (tampered or from an older shape) becomes an empty cart. */
export function parseCartItems(value: unknown): CartItem[] {
  const parsed = cartItemsSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

/**
 * Adds `qty`, never going above `max` (stock or the line limit). `limited` tells the caller
 * the request was cut down, so it can say "Only N left".
 */
export function addItem(
  items: CartItem[],
  productId: string,
  qty: number,
  max: number,
): { items: CartItem[]; limited: boolean } {
  const current = items.find((i) => i.productId === productId)?.qty ?? 0;
  const next = Math.min(current + qty, max);
  const limited = current + qty > max;
  if (next <= 0 || next === current) return { items, limited };
  const exists = current > 0;
  return {
    items: exists
      ? items.map((i) => (i.productId === productId ? { ...i, qty: next } : i))
      : [...items, { productId, qty: next }],
    limited,
  };
}

/** Sets a line's quantity; 0 or less removes it. */
export function setItemQty(items: CartItem[], productId: string, qty: number): CartItem[] {
  if (qty <= 0) return items.filter((i) => i.productId !== productId);
  return items.map((i) => (i.productId === productId ? { ...i, qty: Math.min(qty, 99) } : i));
}
