import { describe, expect, it } from "vitest";
import { securityHeaders } from "./security-headers";

const csp = (supabaseUrl: string, dev: boolean) =>
  securityHeaders({ supabaseUrl, dev }).find((h) => h.key === "Content-Security-Policy")!.value;

describe("securityHeaders", () => {
  it("allows the Supabase origin for images, requests and realtime", () => {
    const value = csp("https://ref.supabase.co/", false);
    expect(value).toContain("img-src 'self' data: blob: https://ref.supabase.co;");
    expect(value).toContain("connect-src 'self' https://ref.supabase.co wss://ref.supabase.co;");
  });

  it("allows eval only in development", () => {
    expect(csp("https://ref.supabase.co", true)).toContain("'unsafe-eval'");
    expect(csp("https://ref.supabase.co", false)).not.toContain("'unsafe-eval'");
  });
});
