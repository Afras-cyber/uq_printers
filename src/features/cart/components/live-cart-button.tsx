"use client";

import { CartButton } from "@/components/shared/cart-button";
import { selectCount, useCart } from "../store";

/** TopBar cart link with the live item count (0 until the saved cart loads after hydration). */
export function LiveCartButton() {
  const count = useCart(selectCount);
  return <CartButton count={count} />;
}
