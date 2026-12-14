"use server";

import { z } from "zod";
import { getDesign } from "@/features/gallery/queries";
import { attachUploads } from "@/features/uploads/server";
import { createAction, ok, rpcFailure, type ActionResult } from "@/lib/action";
import { rateLimitByIp, turnstile } from "@/lib/action-guards";
import { setOrderAccessCookie } from "@/lib/cookies";
import { createAdminClient } from "@/lib/supabase/admin";
import { submitQuoteRequestSchema, submitReloadOrderSchema } from "./schemas";

// Same reasoning as placeShopOrder: generous for shared mobile addresses (CGNAT).
const requestsPerWindow = rateLimitByIp({ scope: "request", limit: 30, windowSeconds: 900 });

/** Picker keys a quote may carry into `quotes.spec` (values are checked as slugs). */
const OPTION_KEYS = ["occasion", "size", "paper", "finish"] as const;

export type SentRequest = {
  code: string;
  /** Files the shop received; fewer than sent means some could not be attached. */
  filesAttached: number;
  filesSent: number;
};

export type DesignForQuote = { slug: string; title: string; serviceSlug: string };

const quoteResponse = z.object({ order_id: z.uuid(), code: z.string() });

const runSubmitQuoteRequest = createAction(
  submitQuoteRequestSchema,
  async (input): Promise<ActionResult<SentRequest>> => {
    // A design only counts when it belongs to this service (and is published: getDesign).
    let designId: string | undefined;
    if (input.designSlug) {
      const found = await getDesign(input.designSlug);
      if (found && "design" in found && found.design.serviceSlug === input.serviceSlug) {
        designId = found.design.id;
      }
    }

    const spec: Record<string, string | number> = { quantity: input.quantity };
    for (const key of OPTION_KEYS) {
      if (input.options[key]) spec[key] = input.options[key];
    }
    if (input.variant === "file" && input.paperSize) spec.paper_size = input.paperSize;
    if (input.variant === "custom" && input.description) spec.description = input.description;
    if (input.date) spec[input.variant === "custom" ? "needed_by" : "event_date"] = input.date;

    const { data, error } = await createAdminClient().rpc("submit_quote", {
      p_idempotency_key: input.idempotencyKey,
      p_name: input.name,
      p_phone: input.phone,
      p_service_slug: input.serviceSlug,
      p_spec: spec,
      p_files: input.files.map((f) => f.fileId),
      p_design_id: designId,
      p_notes: input.notes,
    });
    if (error) {
      const failure = rpcFailure(error);
      if (failure) return failure;
      throw error;
    }
    const placed = quoteResponse.parse(data);

    // Plan §8.10 step 3: move the uploads under the order. The request already exists, so a
    // storage hiccup must not turn it into an error: report how many arrived instead.
    let filesAttached = 0;
    try {
      filesAttached = (
        await attachUploads(
          placed.order_id,
          "design",
          input.files.map((f) => ({ fileId: f.fileId, originalName: f.name })),
        )
      ).length;
    } catch (attachError) {
      console.error(
        "[submitQuoteRequest] attach",
        attachError instanceof Error ? attachError.name : "error",
      );
    }

    await setOrderAccessCookie(placed.code);
    return ok({ code: placed.code, filesAttached, filesSent: input.files.length });
  },
  { guards: [requestsPerWindow, turnstile] },
);

const runSubmitReloadOrder = createAction(
  submitReloadOrderSchema,
  async (input): Promise<ActionResult<{ code: string }>> => {
    const { data, error } = await createAdminClient().rpc("place_reload", {
      p_idempotency_key: input.idempotencyKey,
      p_name: input.name,
      // One number on the form (Figma): the reloaded number is also how the order is tracked.
      p_phone: input.reloadPhone,
      p_provider: input.provider,
      p_reload_phone: input.reloadPhone,
      p_amount_cents: input.amountCents,
    });
    if (error) {
      const failure = rpcFailure(error);
      if (failure) return failure;
      throw error;
    }
    const { code } = z.object({ code: z.string() }).parse(data);
    await setOrderAccessCookie(code);
    return ok({ code });
  },
  { guards: [requestsPerWindow, turnstile] },
);

/** Plan §9 `submitQuoteRequest`: zod → rate limit → Turnstile → `submit_quote` → attach files. */
export async function submitQuoteRequest(input: unknown) {
  return runSubmitQuoteRequest(input);
}

/** Plan §9 `submitReloadOrder`: zod → rate limit → Turnstile → `place_reload`. */
export async function submitReloadOrder(input: unknown) {
  return runSubmitReloadOrder(input);
}

/** Title of the gallery design a quote starts from (`?design=`), for the form's banner. */
export async function getDesignForQuote(slug: unknown): Promise<DesignForQuote | null> {
  const parsed = z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(120)
    .safeParse(slug);
  if (!parsed.success) return null;
  const found = await getDesign(parsed.data);
  if (!found || !("design" in found)) return null;
  const { design } = found;
  return { slug: design.slug, title: design.title, serviceSlug: design.serviceSlug };
}
