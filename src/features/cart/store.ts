"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addItem, parseCartItems, setItemQty, type CartItem } from "./items";

type CartState = {
  items: CartItem[];
  /** Returns true when the quantity was capped by `max`. */
  add: (productId: string, qty: number, max: number) => boolean;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

// Plan §10: Zustand cart persisted to localStorage with a schema version; only ids and qty.
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (productId, qty, max) => {
        const result = addItem(get().items, productId, qty, max);
        set({ items: result.items });
        return result.limited;
      },
      setQty: (productId, qty) => set({ items: setItemQty(get().items, productId, qty) }),
      remove: (productId) => set({ items: setItemQty(get().items, productId, 0) }),
      clear: () => set({ items: [] }),
    }),
    {
      name: "up_cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
      // Validate what comes back from storage; an older version starts empty.
      migrate: () => ({ items: [] }),
      merge: (persisted, current) => ({
        ...current,
        items: parseCartItems((persisted as { items?: unknown } | undefined)?.items),
      }),
      // Rehydrated after mount by <CartHydrator />, so server and first client render match.
      skipHydration: true,
    },
  ),
);

export const selectCount = (state: CartState) =>
  state.items.reduce((sum, item) => sum + item.qty, 0);
