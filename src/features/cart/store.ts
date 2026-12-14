"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addItem, parseCartItems, setItemQty, type CartItem } from "./items";
import { couponCodeSchema } from "./schemas";

type CartState = {
  items: CartItem[];
  /** Coupon the customer applied in the cart; checkout reuses it. Validity is checked live. */
  coupon: string | null;
  /** Returns true when the quantity was capped by `max`. */
  add: (productId: string, qty: number, max: number) => boolean;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  setCoupon: (code: string | null) => void;
  clear: () => void;
};

// Plan §10: Zustand cart persisted to localStorage with a schema version; only ids and qty.
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      coupon: null,
      add: (productId, qty, max) => {
        const result = addItem(get().items, productId, qty, max);
        set({ items: result.items });
        return result.limited;
      },
      setQty: (productId, qty) => set({ items: setItemQty(get().items, productId, qty) }),
      remove: (productId) => set({ items: setItemQty(get().items, productId, 0) }),
      setCoupon: (coupon) => set({ coupon }),
      clear: () => set({ items: [], coupon: null }),
    }),
    {
      name: "up_cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, coupon: state.coupon }),
      // Validate what comes back from storage; an older version starts empty.
      migrate: () => ({ items: [], coupon: null }),
      merge: (persisted, current) => {
        const saved = persisted as { items?: unknown; coupon?: unknown } | undefined;
        const coupon = couponCodeSchema.safeParse(saved?.coupon);
        return {
          ...current,
          items: parseCartItems(saved?.items),
          coupon: coupon.success ? coupon.data : null,
        };
      },
      // Rehydrated after mount by <CartHydrator />, so server and first client render match.
      skipHydration: true,
    },
  ),
);

export const selectCount = (state: CartState) =>
  state.items.reduce((sum, item) => sum + item.qty, 0);

const subscribeHydration = (onChange: () => void) => useCart.persist.onFinishHydration(onChange);

/** False on the server and until <CartHydrator /> has loaded the saved cart. */
export function useCartHydrated() {
  return useSyncExternalStore(
    subscribeHydration,
    () => useCart.persist.hasHydrated(),
    () => false,
  );
}
