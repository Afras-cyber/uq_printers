import { describe, expect, it } from "vitest";
import { normalizeOrderCode, trackOrderSchema } from "./schemas";

describe("normalizeOrderCode", () => {
  it.each([
    ["UP-1042", "UP-1042"],
    ["up-1042", "UP-1042"],
    [" up 1042 ", "UP-1042"],
    ["#UP1042", "UP-1042"],
    ["1042", "UP-1042"],
    ["ABC-1", "ABC-1"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeOrderCode(input)).toBe(expected);
  });
});

describe("trackOrderSchema", () => {
  it("normalises a valid phone and code", () => {
    expect(trackOrderSchema.parse({ phone: "077 123 4567", code: "up1042" })).toEqual({
      phone: "+94771234567",
      code: "UP-1042",
    });
  });

  it("uses message keys for errors", () => {
    const empty = trackOrderSchema.safeParse({ phone: " ", code: "" });
    expect(empty.error?.issues.map((i) => i.message)).toEqual([
      "phoneRequired",
      "orderCodeRequired",
    ]);

    const invalid = trackOrderSchema.safeParse({ phone: "12", code: "UP-12" });
    expect(invalid.error?.issues.map((i) => i.message)).toEqual([
      "phoneInvalid",
      "orderCodeInvalid",
    ]);
  });
});
