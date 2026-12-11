import { describe, expect, it } from "vitest";
import { createOrderToken, ORDER_ACCESS_TTL_SECONDS, verifyOrderToken } from "./order-token";

const SECRET = "a".repeat(64);
const NOW = Date.parse("2026-12-11T10:00:00Z");

describe("order access token", () => {
  it("verifies a fresh token for the same order", () => {
    const token = createOrderToken("UP-1001", SECRET, NOW);
    expect(verifyOrderToken("UP-1001", token, SECRET, NOW)).toBe(true);
  });

  it("is scoped to one order code", () => {
    const token = createOrderToken("UP-1001", SECRET, NOW);
    expect(verifyOrderToken("UP-1002", token, SECRET, NOW)).toBe(false);
  });

  it("expires after 7 days", () => {
    const token = createOrderToken("UP-1001", SECRET, NOW);
    const justBefore = NOW + (ORDER_ACCESS_TTL_SECONDS - 1) * 1000;
    const atExpiry = NOW + ORDER_ACCESS_TTL_SECONDS * 1000;
    expect(verifyOrderToken("UP-1001", token, SECRET, justBefore)).toBe(true);
    expect(verifyOrderToken("UP-1001", token, SECRET, atExpiry)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    const token = createOrderToken("UP-1001", "b".repeat(64), NOW);
    expect(verifyOrderToken("UP-1001", token, SECRET, NOW)).toBe(false);
  });

  it("rejects tampered or malformed tokens", () => {
    const token = createOrderToken("UP-1001", SECRET, NOW);
    const [code, expiresAt, sig] = token.split(".");
    const extended = `${code}.${Number(expiresAt) + 86400}.${sig}`;
    expect(verifyOrderToken("UP-1001", extended, SECRET, NOW)).toBe(false);
    expect(verifyOrderToken("UP-1001", `${token}x`, SECRET, NOW)).toBe(false);
    expect(verifyOrderToken("UP-1001", "", SECRET, NOW)).toBe(false);
    expect(verifyOrderToken("UP-1001", "UP-1001.abc.def", SECRET, NOW)).toBe(false);
    expect(verifyOrderToken("UP-1001", `UP-1001.extra.${expiresAt}.${sig}`, SECRET, NOW)).toBe(
      false,
    );
  });
});
