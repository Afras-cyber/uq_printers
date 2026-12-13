import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "./cursor";

const id = "00000000-0000-4000-8000-000000000001";

describe("gallery cursor", () => {
  it("round-trips per sort", () => {
    expect(decodeCursor(encodeCursor({ v: 1610, id }), "trending")).toEqual({ v: 1610, id });
    const at = "2026-12-13T10:00:00+00:00";
    expect(decodeCursor(encodeCursor({ v: at, id }), "newest")).toEqual({ v: at, id });
  });

  it("rejects anything that could change the filter", () => {
    const evil = encodeCursor({ v: "1),id.gt.(0", id });
    expect(decodeCursor(evil, "trending")).toBeNull();
    expect(decodeCursor(evil, "newest")).toBeNull();
    expect(decodeCursor(encodeCursor({ v: 5, id: "x" }), "popular")).toBeNull();
    expect(decodeCursor(encodeCursor({ v: 5, id }), "newest")).toBeNull();
    expect(decodeCursor("not-base64-json", "trending")).toBeNull();
    expect(decodeCursor(null, "trending")).toBeNull();
  });
});
