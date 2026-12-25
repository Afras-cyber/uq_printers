import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/lib/env.server", () => ({
  getServerEnv: () => ({ ORDER_COOKIE_SECRET: "x".repeat(32) }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

const { clientIpFrom, consumeRateLimit, rateLimitKey } = await import("./rate-limit");

beforeEach(() => rpc.mockReset());

describe("clientIpFrom", () => {
  it("takes the first forwarded address, then x-real-ip, then 'unknown'", () => {
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe(
      "203.0.113.5",
    );
    expect(clientIpFrom(new Headers({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientIpFrom(new Headers())).toBe("unknown");
  });
});

describe("rateLimitKey", () => {
  it("never contains the raw value and differs per scope", () => {
    const key = rateLimitKey("preview_totals", "203.0.113.5");
    expect(key).toMatch(/^preview_totals:[A-Za-z0-9_-]{22}$/);
    expect(key).not.toContain("203.0.113.5");
    expect(rateLimitKey("preview_totals", "203.0.113.5")).toBe(key);
    expect(rateLimitKey("track", "203.0.113.5").split(":")[1]).not.toBe(key.split(":")[1]);
  });
});

describe("consumeRateLimit", () => {
  it("passes the key, limit and window to the RPC and returns its verdict", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(consumeRateLimit("k:abc", 5, 900)).resolves.toBe(false);
    expect(rpc).toHaveBeenCalledWith("consume_rate_limit", {
      p_key: "k:abc",
      p_limit: 5,
      p_window_seconds: 900,
    });
  });

  it("throws database errors", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } });
    await expect(consumeRateLimit("k:abc", 5, 900)).rejects.toMatchObject({ code: "57014" });
  });
});
