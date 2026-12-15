import { describe, expect, it } from "vitest";
import { countdownParts } from "./countdown";

const now = Date.parse("2026-12-11T10:00:00Z");

describe("countdownParts", () => {
  it("splits into days, padded hours and minutes", () => {
    expect(countdownParts("2026-12-13T11:00:00Z", now)).toEqual({
      days: 2,
      hours: "01",
      minutes: "00",
    });
  });

  it("rounds partial minutes up", () => {
    expect(countdownParts(new Date(now + 30_000), now)).toEqual({
      days: 0,
      hours: "00",
      minutes: "01",
    });
  });

  it("returns null once the end time has passed or is invalid", () => {
    expect(countdownParts(new Date(now), now)).toBeNull();
    expect(countdownParts("2026-12-10T10:00:00Z", now)).toBeNull();
    expect(countdownParts("not a date", now)).toBeNull();
  });
});
