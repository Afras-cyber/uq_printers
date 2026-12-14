import { describe, expect, it } from "vitest";
import { isSessionExpired, roleAtLeast, safeAdminPath, signedInAt } from "./rules";

describe("roleAtLeast", () => {
  it("orders staff < manager < owner", () => {
    expect(roleAtLeast("owner", "manager")).toBe(true);
    expect(roleAtLeast("manager", "manager")).toBe(true);
    expect(roleAtLeast("staff", "manager")).toBe(false);
    expect(roleAtLeast("manager", "owner")).toBe(false);
  });
});

describe("session age", () => {
  const now = Date.UTC(2026, 11, 14, 12);
  const at = (hoursAgo: number) => now / 1000 - hoursAgo * 3600;

  it("counts from the first sign-in method, not the refreshed iat", () => {
    const claims = {
      iat: at(0.1),
      amr: [
        { method: "totp", timestamp: at(11) },
        { method: "password", timestamp: at(11.5) },
      ],
    };
    expect(signedInAt(claims)).toBe(at(11.5));
    expect(isSessionExpired(claims, now)).toBe(false);
    expect(isSessionExpired({ amr: [{ method: "password", timestamp: at(12.1) }] }, now)).toBe(
      true,
    );
  });

  it("falls back to iat, and treats a token without times as expired", () => {
    expect(isSessionExpired({ iat: at(1), amr: ["password"] }, now)).toBe(false);
    expect(isSessionExpired({}, now)).toBe(true);
  });
});

describe("safeAdminPath", () => {
  it("keeps admin paths with their query", () => {
    expect(safeAdminPath("/admin/orders?status=received")).toBe("/admin/orders?status=received");
    expect(safeAdminPath("/admin")).toBe("/admin");
  });

  it("sends anything else to the dashboard", () => {
    for (const next of [
      null,
      "",
      "/",
      "/track",
      "https://evil.example/admin",
      "//evil.example/admin",
      "/admin//evil.example",
      "/admin\\evil",
      "/administrator",
      "/admin/login",
      "/admin/login/setup",
    ]) {
      expect(safeAdminPath(next)).toBe("/admin");
    }
  });
});
