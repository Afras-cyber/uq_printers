import { describe, expect, it } from "vitest";
import { quickToggleSchema } from "./schemas";

describe("quickToggleSchema", () => {
  it("accepts the three dashboard switches", () => {
    for (const toggle of ["emergencyClosed", "freeDelivery", "codFee"]) {
      expect(quickToggleSchema.safeParse({ toggle, value: true }).success).toBe(true);
    }
  });

  it("rejects other settings and non-boolean values", () => {
    expect(quickToggleSchema.safeParse({ toggle: "shopName", value: true }).success).toBe(false);
    expect(quickToggleSchema.safeParse({ toggle: "codFee", value: "on" }).success).toBe(false);
  });
});
