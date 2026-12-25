import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env.server", () => ({
  getServerEnv: () => ({ TURNSTILE_SECRET_KEY: "test-secret" }),
}));

const { verifyTurnstile } = await import("./turnstile");

function mockFetch(response: Response | Error) {
  const fn = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("verifyTurnstile", () => {
  it("accepts a token Cloudflare reports as successful and sends secret + address", async () => {
    const fetch = mockFetch(Response.json({ success: true }));
    await expect(verifyTurnstile("token-1", "203.0.113.5")).resolves.toBe(true);
    const body = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1]
      .body as URLSearchParams;
    expect(body.get("secret")).toBe("test-secret");
    expect(body.get("response")).toBe("token-1");
    expect(body.get("remoteip")).toBe("203.0.113.5");
  });

  it("rejects without calling Cloudflare when the token is empty", async () => {
    const fetch = mockFetch(Response.json({ success: true }));
    await expect(verifyTurnstile("")).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails closed on a rejected token, an HTTP error or a network error", async () => {
    mockFetch(Response.json({ success: false, "error-codes": ["invalid-input-response"] }));
    await expect(verifyTurnstile("bad")).resolves.toBe(false);
    mockFetch(new Response("oops", { status: 500 }));
    await expect(verifyTurnstile("token")).resolves.toBe(false);
    mockFetch(new Error("network down"));
    await expect(verifyTurnstile("token")).resolves.toBe(false);
  });

  it("leaves out an unknown address", async () => {
    const fetch = mockFetch(Response.json({ success: true }));
    await verifyTurnstile("token", "unknown");
    const body = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1]
      .body as URLSearchParams;
    expect(body.has("remoteip")).toBe(false);
  });
});
