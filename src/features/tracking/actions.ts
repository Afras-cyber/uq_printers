"use server";

import { z } from "zod";
import { createAction, fail, ok, rpcFailure, type ActionResult } from "@/lib/action";
import { rateLimitByIp } from "@/lib/action-guards";
import { hasOrderAccess, setOrderAccessCookie } from "@/lib/cookies";
import { consumeRateLimit, getClientIp, peekRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";
import { orderActionSchemas, trackOrderSchema } from "./schemas";

// Plan §7: 5 lookups per 15 min per address and per phone; Turnstile after 3 failures.
const TRACK_LIMIT = 5;
const TRACK_WINDOW = 900;
const FAILURES_BEFORE_BOT_CHECK = 3;

const trackInputSchema = trackOrderSchema.extend({
  turnstileToken: z.string().max(2048).optional(),
});

const runTrackOrder = createAction(
  trackInputSchema,
  async ({ phone, code, turnstileToken }): Promise<ActionResult<{ code: string }>> => {
    const ip = await getClientIp();
    const [byIp, byPhone] = await Promise.all([
      consumeRateLimit(rateLimitKey("track_ip", ip), TRACK_LIMIT, TRACK_WINDOW),
      consumeRateLimit(rateLimitKey("track_phone", phone), TRACK_LIMIT, TRACK_WINDOW),
    ]);
    if (!byIp || !byPhone) return fail("rate_limited");

    const failKey = rateLimitKey("track_fail", ip);
    const failures = await peekRateLimit(failKey, TRACK_WINDOW);
    if (
      failures >= FAILURES_BEFORE_BOT_CHECK &&
      !(await verifyTurnstile(turnstileToken ?? "", ip))
    ) {
      return fail("bot_check", { botCheck: ["required"] });
    }

    const { error } = await createAdminClient().rpc("track_order", {
      p_phone: phone,
      p_code: code,
    });
    if (error) {
      const failure = rpcFailure(error);
      if (failure?.code !== "not_found") {
        if (failure) return failure;
        throw error;
      }
      // Same generic message for an unknown code and a wrong phone.
      await consumeRateLimit(failKey, 1000, TRACK_WINDOW);
      return failures + 1 >= FAILURES_BEFORE_BOT_CHECK
        ? fail("not_found", { botCheck: ["required"] })
        : fail("not_found");
    }
    await setOrderAccessCookie(code);
    return ok({ code });
  },
);

/** Plan §9 `trackOrder`: phone + code → order cookie, then the page reads the order by code. */
export async function trackOrder(input: unknown) {
  return runTrackOrder(input);
}

// ---------------------------------------------------------------------------
// Actions on an order this browser already opened (cookie required)
// ---------------------------------------------------------------------------
const orderActionsPerWindow = rateLimitByIp({
  scope: "order_action",
  limit: 20,
  windowSeconds: 600,
});

type Changed = ActionResult<{ code: string; status: string }>;

async function callOrderRpc(
  code: string,
  rpc: (
    db: ReturnType<typeof createAdminClient>,
  ) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>,
): Promise<Changed> {
  if (!(await hasOrderAccess(code))) return fail("forbidden");
  const { data, error } = await rpc(createAdminClient());
  if (error) {
    const failure = rpcFailure(error);
    if (failure) return failure;
    throw error;
  }
  const result = z.object({ code: z.string(), status: z.string() }).safeParse(data);
  return ok(result.success ? result.data : { code, status: "" });
}

const runAcceptQuote = createAction(
  orderActionSchemas.accept,
  ({ code, paymentMethod }) =>
    callOrderRpc(code, (db) =>
      db.rpc("customer_quote_action", {
        p_code: code,
        p_action: "accept",
        p_payment_method: paymentMethod,
      }),
    ),
  { guards: [orderActionsPerWindow] },
);

const runDeclineQuote = createAction(
  orderActionSchemas.code,
  ({ code }) =>
    callOrderRpc(code, (db) =>
      db.rpc("customer_quote_action", { p_code: code, p_action: "decline" }),
    ),
  { guards: [orderActionsPerWindow] },
);

const runCancelOrder = createAction(
  orderActionSchemas.cancel,
  ({ code, reason }) =>
    callOrderRpc(code, (db) => db.rpc("customer_cancel", { p_code: code, p_reason: reason })),
  { guards: [orderActionsPerWindow] },
);

const runSendOrderMessage = createAction(
  orderActionSchemas.message,
  async ({ code, body }) => {
    const res = await callOrderRpc(code, (db) =>
      db.rpc("customer_message", { p_code: code, p_body: body }),
    );
    return res;
  },
  { guards: [orderActionsPerWindow] },
);

/** Plan §9 `acceptQuote`: cookie → `customer_quote_action(accept, payment)`. */
export async function acceptQuote(input: unknown) {
  return runAcceptQuote(input);
}

/** Plan §9 `declineQuote`: cookie → `customer_quote_action(decline)`. */
export async function declineQuote(input: unknown) {
  return runDeclineQuote(input);
}

/** Plan §9 `cancelOrder`: cookie → `customer_cancel`. */
export async function cancelOrder(input: unknown) {
  return runCancelOrder(input);
}

/** "Ask for changes" / a question to the shop: cookie → `customer_message`. */
export async function sendOrderMessage(input: unknown) {
  return runSendOrderMessage(input);
}
