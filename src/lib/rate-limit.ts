import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/** First address in `x-forwarded-for` (set by Vercel), or "unknown" in odd local setups. */
export function clientIpFrom(headerList: Pick<Headers, "get">): string {
  return (
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerList.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

/** Client address of the current Server Function or Route Handler request. */
export async function getClientIp(): Promise<string> {
  return clientIpFrom(await headers());
}

/**
 * `scope:<salted hash>` so rate_limits never stores a raw address or phone number.
 * The scope is part of the hash, so one value gives unrelated keys in different scopes.
 */
export function rateLimitKey(scope: string, value: string): string {
  const hash = createHmac("sha256", getServerEnv().ORDER_COOKIE_SECRET)
    .update(`${scope}:${value}`)
    .digest("base64url")
    .slice(0, 22);
  return `${scope}:${hash}`;
}

/**
 * Counts one hit in a fixed window (`consume_rate_limit` RPC). Returns true while the key is
 * within `limit` hits per `windowSeconds`. Database errors throw.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("consume_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  return data;
}
