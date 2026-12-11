import { describe, expect, it } from "vitest";
import { formatPhone, isLkMobile, normalizePhone } from "./phone";

describe("normalizePhone", () => {
  it("normalises Sri Lankan formats to the same E.164 number", () => {
    for (const input of [
      "0771234567",
      "077 123 4567",
      "+94771234567",
      "94771234567",
      " 077-123-4567 ",
    ]) {
      expect(normalizePhone(input)).toBe("+94771234567");
    }
  });

  it("accepts Sri Lankan landlines", () => {
    expect(normalizePhone("011 234 5678")).toBe("+94112345678");
  });

  it("accepts valid international numbers", () => {
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
  });

  it("rejects invalid numbers", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("not a phone")).toBeNull();
  });
});

describe("isLkMobile", () => {
  it("distinguishes mobiles from landlines", () => {
    expect(isLkMobile("+94771234567")).toBe(true);
    expect(isLkMobile("+94112345678")).toBe(false);
    expect(isLkMobile("+442079460958")).toBe(false);
  });
});

describe("formatPhone", () => {
  it("shows Sri Lankan numbers in national format", () => {
    expect(formatPhone("+94771234567")).toBe("077 123 4567");
  });

  it("shows other numbers in international format", () => {
    expect(formatPhone("+442079460958")).toBe("+44 20 7946 0958");
  });
});
