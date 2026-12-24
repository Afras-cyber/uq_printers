import { describe, expect, it } from "vitest";
import { offerFormSchema, toSaveOfferArgs, toShopLocal, type OfferFormValues } from "./schemas";

const base: OfferFormValues = {
  title: " Year-end sale ",
  kind: "percent",
  percent: "15",
  amount: "",
  startsAt: "2026-12-20T09:00",
  endsAt: "2026-12-31T23:59",
  minSubtotal: "1,000",
  maxDiscount: "500",
  showBanner: true,
  bannerText: "15% off everything",
  autoApply: true,
  couponCode: "",
  maxUses: "",
  perPhoneLimit: "",
  stackable: true,
  isActive: true,
  targets: [
    { type: "all_products", ref: null, isExclusion: false },
    { type: "product_kind", ref: "past_paper", isExclusion: true },
  ],
};

const errors = (values: Partial<OfferFormValues>) => {
  const result = offerFormSchema.safeParse({ ...base, ...values });
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe("offerFormSchema", () => {
  it("builds the save_offer arguments in Colombo time and cents", () => {
    const args = toSaveOfferArgs(offerFormSchema.parse(base));
    expect(args.p_id).toBeNull();
    expect(args.p_offer).toMatchObject({
      title: "Year-end sale",
      value: 15,
      starts_at: "2026-12-20T09:00:00+05:30",
      ends_at: "2026-12-31T23:59:00+05:30",
      min_subtotal_cents: 100000,
      max_discount_cents: 50000,
      auto_apply: true,
    });
    expect(args.p_targets).toEqual([
      { target_type: "all_products", target_ref: null, is_exclusion: false },
      { target_type: "product_kind", target_ref: "past_paper", is_exclusion: true },
    ]);
    expect(args.p_coupon).toBeNull();
  });

  it("checks the value for the kind", () => {
    expect(errors({ percent: "120" })).toHaveProperty("percent", "percentInvalid");
    expect(errors({ kind: "fixed", amount: "0", maxDiscount: "" })).toHaveProperty(
      "amount",
      "amountInvalid",
    );
    expect(errors({ kind: "fixed", amount: "250" })).toHaveProperty(
      "maxDiscount",
      "capPercentOnly",
    );
    const fixed = toSaveOfferArgs(
      offerFormSchema.parse({ ...base, kind: "fixed", amount: "250", maxDiscount: "" }),
    );
    expect(fixed.p_offer.value).toBe(25000);
  });

  it("checks the window, banner and targets", () => {
    expect(errors({ endsAt: "2026-12-19T09:00" })).toHaveProperty("endsAt", "endBeforeStart");
    expect(errors({ bannerText: "" })).toHaveProperty("bannerText", "bannerRequired");
    expect(
      errors({ targets: [{ type: "all_products", ref: null, isExclusion: true }] }),
    ).toHaveProperty("targets", "targetsRequired");
    expect(
      errors({ targets: [{ type: "service", ref: null, isExclusion: false }] }),
    ).toHaveProperty("targets", "targetIncomplete");
  });

  it("needs a valid code for coupon offers and upper-cases it", () => {
    expect(errors({ autoApply: false, couponCode: "x" })).toHaveProperty(
      "couponCode",
      "codeInvalid",
    );
    const args = toSaveOfferArgs(
      offerFormSchema.parse({
        ...base,
        autoApply: false,
        couponCode: "save15",
        maxUses: "100",
        perPhoneLimit: "1",
      }),
    );
    expect(args.p_coupon).toEqual({ code: "SAVE15", max_uses: 100, per_phone_limit: 1 });
  });

  it("drops duplicate targets and refs on broad targets", () => {
    const args = toSaveOfferArgs(
      offerFormSchema.parse({
        ...base,
        targets: [
          { type: "all", ref: "stale", isExclusion: false },
          { type: "all", ref: null, isExclusion: false },
        ],
      }),
    );
    expect(args.p_targets).toEqual([{ target_type: "all", target_ref: null, is_exclusion: false }]);
  });

  it("round-trips a stored time to the datetime-local value", () => {
    expect(toShopLocal("2026-12-20T03:30:00Z")).toBe("2026-12-20T09:00");
  });
});
