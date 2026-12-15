import "server-only";
import { fail, type ActionGuard } from "@/lib/action";
import { consumeRateLimit, getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";

type RateLimitRule = {
  /** Key prefix in rate_limits, e.g. "preview_totals". */
  scope: string;
  limit: number;
  windowSeconds: number;
};

/** Fixed-window limit per client address → `rate_limited`. */
export function rateLimitByIp({
  scope,
  limit,
  windowSeconds,
}: RateLimitRule): ActionGuard<unknown> {
  return async () => {
    const allowed = await consumeRateLimit(
      rateLimitKey(scope, await getClientIp()),
      limit,
      windowSeconds,
    );
    return allowed ? null : fail("rate_limited");
  };
}

/** Verifies `input.turnstileToken` with Cloudflare → `bot_check`. */
export const turnstile: ActionGuard<{ turnstileToken: string }> = async (input) =>
  (await verifyTurnstile(input.turnstileToken, await getClientIp())) ? null : fail("bot_check");
