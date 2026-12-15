import { describe, expect, it } from "vitest";
import { bottomNavItems, isNavItemActive } from "./nav-items";

const activeKey = (pathname: string) =>
  bottomNavItems.filter((item) => isNavItemActive(item, pathname)).map((item) => item.key);

describe("isNavItemActive", () => {
  it("matches Home only on the exact root", () => {
    expect(activeKey("/")).toEqual(["home"]);
    expect(activeKey("/shop")).toEqual(["shop"]);
  });

  it("keeps Services active inside the gallery and Cart during checkout", () => {
    expect(activeKey("/gallery/floral-gold-foil")).toEqual(["services"]);
    expect(activeKey("/checkout")).toEqual(["cart"]);
    expect(activeKey("/order/UP-1042/payment")).toEqual(["track"]);
  });

  it("does not match a different route that shares a prefix", () => {
    expect(activeKey("/shopping-guide")).toEqual([]);
  });
});
