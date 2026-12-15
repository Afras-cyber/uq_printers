import { describe, expect, it } from "vitest";
import { adminNavItems, isAdminNavActive, navItemsFor } from "./nav";

const keys = (role: Parameters<typeof navItemsFor>[0]) => navItemsFor(role).map((i) => i.key);

describe("admin nav", () => {
  it("has exactly 3 phone tabs: dashboard, orders, quotes (More is the 4th)", () => {
    expect(adminNavItems.filter((i) => i.tab).map((i) => i.key)).toEqual([
      "dashboard",
      "orders",
      "quotes",
    ]);
  });

  it("shows each role only the modules it may use (Plan §11.3)", () => {
    expect(keys("staff")).toEqual([
      "dashboard",
      "orders",
      "quotes",
      "payments",
      "customers",
      "products",
      "settings",
    ]);
    expect(keys("manager")).not.toContain("staff");
    expect(keys("manager")).toEqual(expect.arrayContaining(["offers", "reports", "audit"]));
    expect(keys("owner")).toHaveLength(adminNavItems.length);
  });

  it("matches the dashboard exactly and other modules by prefix", () => {
    const [dashboard, orders] = adminNavItems;
    expect(isAdminNavActive(dashboard!, "/admin")).toBe(true);
    expect(isAdminNavActive(dashboard!, "/admin/orders")).toBe(false);
    expect(isAdminNavActive(orders!, "/admin/orders")).toBe(true);
    expect(isAdminNavActive(orders!, "/admin/orders/abc")).toBe(true);
    expect(isAdminNavActive(orders!, "/admin/ordersx")).toBe(false);
  });
});
