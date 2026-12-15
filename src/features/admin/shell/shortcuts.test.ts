import { describe, expect, it } from "vitest";
import { readShortcut, SEQUENCE_MS } from "./shortcuts";

const press = (key: string, extra: Partial<Parameters<typeof readShortcut>[0]> = {}) => ({
  key,
  typing: false,
  ...extra,
});

describe("readShortcut", () => {
  it("focuses search on /", () => {
    expect(readShortcut(press("/"), null, 0)).toEqual({ type: "focusSearch" });
  });

  it("goes to a section with g then a letter", () => {
    expect(readShortcut(press("g"), null, 1000)).toEqual({ type: "pending" });
    expect(readShortcut(press("o"), 1000, 1500)).toEqual({
      type: "navigate",
      href: "/admin/orders",
    });
    expect(readShortcut(press("Q"), 1000, 1500)).toEqual({
      type: "navigate",
      href: "/admin/quotes",
    });
    expect(readShortcut(press("d"), 1000, 1500)).toEqual({ type: "navigate", href: "/admin" });
    expect(readShortcut(press("x"), 1000, 1500)).toEqual({ type: "none" });
  });

  it("forgets g after the time limit", () => {
    expect(readShortcut(press("o"), 1000, 1000 + SEQUENCE_MS + 1)).toEqual({ type: "none" });
  });

  it("never fires while typing or with a modifier", () => {
    expect(readShortcut(press("/", { typing: true }), null, 0)).toEqual({ type: "none" });
    expect(readShortcut(press("o", { typing: true }), 0, 10)).toEqual({ type: "none" });
    expect(readShortcut(press("g", { ctrlKey: true }), null, 0)).toEqual({ type: "none" });
    expect(readShortcut(press("/", { metaKey: true }), null, 0)).toEqual({ type: "none" });
  });
});
