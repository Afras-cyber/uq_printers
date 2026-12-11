import { describe, expect, it } from "vitest";
import { publicEnv } from "./env";

describe("env", () => {
  it("provides safe defaults for publicEnv", () => {
    expect(publicEnv.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
    expect(publicEnv.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:54321");
    expect(publicEnv.NEXT_PUBLIC_WHATSAPP_NUMBER).toBe("+94770000000");
  });
});
