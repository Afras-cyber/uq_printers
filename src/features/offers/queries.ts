import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/lib/cache-tags";
import { QueryError } from "@/lib/query-error";
import { createPublicClient } from "@/lib/supabase/public";
import { toOffer } from "./mappers";
import type { Offer } from "./types";

/**
 * Live offers (RLS returns only active offers inside their date window), soonest ending
 * first. Cached for minutes because the window moves with time: the OfferBar countdown hides
 * an ended offer on the client and place_order rechecks the window on the server.
 */
export async function getActiveOffers(): Promise<Offer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(cacheTags.offers);

  const { data, error } = await createPublicClient()
    .from("offers")
    .select(
      "id, title, kind, value, starts_at, ends_at, show_banner, banner_text, min_subtotal_cents, max_discount_cents, auto_apply, offer_targets(target_type, target_ref, is_exclusion)",
    )
    .order("ends_at", { ascending: true, nullsFirst: false });
  if (error) throw new QueryError("getActiveOffers", error);
  return data.map(toOffer);
}
