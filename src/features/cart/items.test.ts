import { describe, expect, it } from "vitest";
import { addItem, parseCartItems, setItemQty } from "./items";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

describe("addItem", () => {
  it("adds a new line and increments an existing one", () => {
    const first = addItem([], A, 1, 99);
    expect(first).toEqual({ items: [{ productId: A, qty: 1 }], limited: false });
    expect(addItem(first.items, A, 2, 99).items).toEqual([{ productId: A, qty: 3 }]);
  });

  it("caps at the maximum and reports it", () => {
    expect(addItem([{ productId: A, qty: 5 }], A, 3, 6)).toEqual({
      items: [{ productId: A, qty: 6 }],
      limited: true,
    });
    // Already at the cap: unchanged, still limited.
    const items = [{ productId: A, qty: 6 }];
    expect(addItem(items, A, 1, 6)).toEqual({ items, limited: true });
  });

  it("never adds an out-of-stock product", () => {
    expect(addItem([], B, 1, 0)).toEqual({ items: [], limited: true });
  });
});

describe("setItemQty", () => {
  it("updates, caps and removes", () => {
    const items = [
      { productId: A, qty: 2 },
      { productId: B, qty: 1 },
    ];
    expect(setItemQty(items, A, 4)[0].qty).toBe(4);
    expect(setItemQty(items, A, 500)[0].qty).toBe(99);
    expect(setItemQty(items, B, 0)).toEqual([{ productId: A, qty: 2 }]);
  });
});

describe("parseCartItems", () => {
  it("accepts valid lines and drops tampered data", () => {
    expect(parseCartItems([{ productId: A, qty: 2 }])).toEqual([{ productId: A, qty: 2 }]);
    expect(parseCartItems([{ productId: A, qty: 2, priceCents: 1 }])).toEqual([
      { productId: A, qty: 2 },
    ]);
    expect(parseCartItems([{ productId: "x", qty: 2 }])).toEqual([]);
    expect(parseCartItems([{ productId: A, qty: 0 }])).toEqual([]);
    expect(parseCartItems("nope")).toEqual([]);
  });
});
