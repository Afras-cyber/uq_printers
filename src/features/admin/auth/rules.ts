import type { Database } from "@/types/database";

export type StaffRole = Database["public"]["Enums"]["staff_role"];

// Plan §11.3: each role can do everything the one before it can.
const RANK: Record<StaffRole, number> = { staff: 0, manager: 1, owner: 2 };

export function roleAtLeast(role: StaffRole, min: StaffRole): boolean {
  return RANK[role] >= RANK[min];
}

/** Plan §7 "Stolen staff account": a staff session lasts 12 hours from sign-in. */
export const SESSION_MAX_SECONDS = 12 * 60 * 60;

type SessionClaims = { iat?: number; amr?: unknown };

/**
 * When the user signed in (seconds): the first `amr` entry, which token refreshes keep.
 * Falls back to `iat` if the token carries no sign-in times.
 */
export function signedInAt(claims: SessionClaims): number | null {
  const times = Array.isArray(claims.amr)
    ? claims.amr.flatMap((entry: unknown) =>
        entry &&
        typeof entry === "object" &&
        "timestamp" in entry &&
        typeof entry.timestamp === "number"
          ? [entry.timestamp]
          : [],
      )
    : [];
  if (times.length > 0) return Math.min(...times);
  return typeof claims.iat === "number" ? claims.iat : null;
}

export function isSessionExpired(claims: SessionClaims, now = Date.now()): boolean {
  const started = signedInAt(claims);
  return started === null || now / 1000 - started > SESSION_MAX_SECONDS;
}

/**
 * Where to go after signing in: only an /admin path on this site (never `//host` or a
 * scheme), else the dashboard.
 */
export function safeAdminPath(next: string | null | undefined): string {
  if (!next || !/^\/admin(?:[/?#]|$)/.test(next) || next.startsWith("/admin/login")) {
    return "/admin";
  }
  return next.includes("\\") || next.includes("//") ? "/admin" : next;
}
