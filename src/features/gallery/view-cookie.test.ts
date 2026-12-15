import { describe, expect, it } from "vitest";
import { isBot, secondsUntilShopMidnight, viewedToday, withView } from "./view-cookie";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
// 20:00 in Colombo on 13 Dec 2026.
const now = new Date("2026-12-13T14:30:00Z");

describe("view cookie", () => {
  it("reads today's ids and ignores other days or junk", () => {
    expect(viewedToday(`2026-12-13:${A}.${B}`, now)).toEqual([A, B]);
    expect(viewedToday(`2026-12-12:${A}`, now)).toEqual([]);
    expect(viewedToday(`2026-12-13:${A}.nope`, now)).toEqual([A]);
    expect(viewedToday(undefined, now)).toEqual([]);
  });

  it("appends without duplicates and caps the list", () => {
    expect(withView([A], B, now)).toBe(`2026-12-13:${A}.${B}`);
    expect(withView([A, B], A, now)).toBe(`2026-12-13:${B}.${A}`);
    const many = Array.from(
      { length: 45 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    );
    expect(withView(many, A, now).split(":")[1].split(".")).toHaveLength(40);
  });

  it("expires at Colombo midnight", () => {
    expect(secondsUntilShopMidnight(now)).toBe(4 * 3600);
    // 23:59:30 Colombo → never less than a minute.
    expect(secondsUntilShopMidnight(new Date("2026-12-13T18:29:30Z"))).toBe(60);
  });

  it("detects bots and empty user agents", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("Mozilla/5.0 Chrome-Lighthouse")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile")).toBe(false);
  });
});
