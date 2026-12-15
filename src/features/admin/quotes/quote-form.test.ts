import { describe, expect, it } from "vitest";
import { endOfShopDay, sendQuoteSchemaAt, shopDatePlus, validUntilRange } from "./quote-form";

// 2026-12-15 20:00 in Colombo (14:30 UTC).
const NOW = new Date("2026-12-15T14:30:00Z");
const schema = sendQuoteSchemaAt(() => NOW);
const ORDER = "8a7f3c1e-2b4d-4e6f-9a1b-3c5d7e9f1a2b";

const base = {
  orderId: ORDER,
  lines: [{ label: "100 invitations", amount: "12,500" }],
  validUntil: "2026-12-22",
};

describe("quote dates", () => {
  it("uses Colombo calendar days", () => {
    // 23:00 Colombo on the 15th is still the 15th, though UTC is the 15th too; 01:00 on the
    // 16th Colombo is 19:30 UTC on the 15th.
    expect(shopDatePlus(0, new Date("2026-12-15T19:30:00Z"))).toBe("2026-12-16");
    expect(validUntilRange(NOW)).toEqual({ min: "2026-12-16", max: "2027-03-15" });
    expect(endOfShopDay("2026-12-22")).toBe("2026-12-22T23:59:59+05:30");
  });
});

describe("sendQuoteSchema", () => {
  it("parses rupees to cents and drops an empty delivery fee", () => {
    const parsed = schema.parse({ ...base, deliveryFee: "" });
    expect(parsed.lines).toEqual([{ label: "100 invitations", amount: 1_250_000 }]);
    expect(parsed.deliveryFee).toBeUndefined();
    expect(schema.parse({ ...base, deliveryFee: "450" }).deliveryFee).toBe(45_000);
  });

  it("rejects empty lines, bad amounts and a zero total", () => {
    const errors = (input: unknown) => schema.safeParse(input).error?.issues.map((i) => i.message);
    expect(errors({ ...base, lines: [] })).toEqual(["quoteLines"]);
    expect(errors({ ...base, lines: [{ label: " ", amount: "10" }] })).toEqual(["quoteLineLabel"]);
    expect(errors({ ...base, lines: [{ label: "x", amount: "abc" }] })).toEqual(["feeInvalid"]);
    expect(errors({ ...base, lines: [{ label: "x", amount: "0" }] })).toEqual(["quoteTotal"]);
  });

  it("keeps the validity date between tomorrow and 90 days", () => {
    const path = (validUntil: string) =>
      schema.safeParse({ ...base, validUntil }).error?.issues[0]?.path;
    expect(path("2026-12-15")).toEqual(["validUntil"]);
    expect(path("2026-12-16")).toBeUndefined();
    expect(path("2027-03-15")).toBeUndefined();
    expect(path("2027-03-16")).toEqual(["validUntil"]);
    expect(path("22/12/2026")).toEqual(["validUntil"]);
  });
});
