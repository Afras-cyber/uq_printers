import { describe, expect, it } from "vitest";
import { getCategories, getFeaturedProducts, getServices } from "@/features/catalog/queries";
import { getTrendingDesigns } from "@/features/gallery/queries";
import { pickBannerOffer } from "@/features/offers/mappers";
import { getActiveOffers } from "@/features/offers/queries";
import { getShopInfo, getShopStatus } from "@/features/shop-status/queries";

// Runs against the seeded hosted dev DB (supabase/seed.sql) as anon.
describe("home queries (anon, hosted dev DB)", () => {
  it("getShopStatus returns a valid live state", async () => {
    const status = await getShopStatus();
    if (status.isOpen) expect(Date.parse(status.closesAt)).toBeGreaterThan(Date.now());
    else expect(status.reason).toMatch(/^(emergency|closure|closed_day|before_hours|after_hours)$/);
  });

  it("getShopInfo returns seven weekdays with Friday closed", async () => {
    const info = await getShopInfo();
    expect(info.hours).toHaveLength(7);
    expect(info.hours[5]).toMatchObject({ weekday: 5, isClosed: true });
    expect(info.hours[1]).toMatchObject({ isClosed: false, opens: "08:30", closes: "18:30" });
  });

  it("getServices lists active services in order with price hints", async () => {
    const services = await getServices();
    expect(services.map((s) => s.slug).slice(0, 2)).toEqual(["invitations", "certificates"]);
    expect(services.find((s) => s.slug === "invitations")?.fromCents).toBe(6000);
  });

  it("getCategories includes the top-level shop chips", async () => {
    const topLevel = (await getCategories()).filter((c) => c.parentId === null);
    expect(topLevel.map((c) => c.slug)).toEqual(
      expect.arrayContaining(["school-books", "story-books", "past-papers", "stationery"]),
    );
  });

  it("getFeaturedProducts puts discounted products first and hides drafts", async () => {
    const products = await getFeaturedProducts(4);
    expect(products.length).toBeLessThanOrEqual(4);
    expect(products[0]?.compareAtCents).not.toBeNull();
    expect(products.map((p) => p.slug)).not.toContain("draft-scientific-calculator");
  });

  it("getActiveOffers returns live offers with targets and a banner pick", async () => {
    const offers = await getActiveOffers();
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.every((o) => o.targets.length > 0)).toBe(true);
    expect(pickBannerOffer(offers, new Date())?.showBanner).toBe(true);
  });

  it("getTrendingDesigns is ordered with pinned designs first", async () => {
    const designs = await getTrendingDesigns(6);
    expect(designs.length).toBeGreaterThan(0);
    expect(designs.length).toBeLessThanOrEqual(6);
    const firstUnpinned = designs.findIndex((d) => !d.pinned);
    if (firstUnpinned !== -1)
      expect(designs.slice(firstUnpinned).every((d) => !d.pinned)).toBe(true);
  });
});
