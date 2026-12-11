import { describe, expect, it } from "vitest";
import { formatLKR, parseRupeesToCents } from "./money";

describe("formatLKR", () => {
  it("formats cents as rupees with grouping and two decimals", () => {
    expect(formatLKR(125000)).toBe("Rs. 1,250.00");
    expect(formatLKR(5)).toBe("Rs. 0.05");
    expect(formatLKR(0)).toBe("Rs. 0.00");
    expect(formatLKR(123456789)).toBe("Rs. 1,234,567.89");
  });

  it("drops .00 for whole rupees in auto mode only", () => {
    expect(formatLKR(18000, { cents: "auto" })).toBe("Rs. 180");
    expect(formatLKR(18050, { cents: "auto" })).toBe("Rs. 180.50");
  });

  it("puts the sign before the currency", () => {
    expect(formatLKR(-10000)).toBe("-Rs. 100.00");
  });

  it("rejects non-integer cents", () => {
    expect(() => formatLKR(10.5)).toThrow(TypeError);
  });
});

describe("parseRupeesToCents", () => {
  it("parses rupee strings without float errors", () => {
    expect(parseRupeesToCents("1250")).toBe(125000);
    expect(parseRupeesToCents("1,250.5")).toBe(125050);
    expect(parseRupeesToCents(" 0.29 ")).toBe(29);
    expect(parseRupeesToCents("19.99")).toBe(1999);
  });

  it("rejects invalid input", () => {
    expect(parseRupeesToCents("")).toBeNull();
    expect(parseRupeesToCents("-5")).toBeNull();
    expect(parseRupeesToCents("1.234")).toBeNull();
    expect(parseRupeesToCents("abc")).toBeNull();
  });
});
