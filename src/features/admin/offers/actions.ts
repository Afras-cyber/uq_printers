"use server";

import { revalidateTag, updateTag } from "next/cache";
import { getActionStaff } from "@/features/admin/auth/session";
import { createAction, fail, ok, rpcFailure } from "@/lib/action";
import { cacheTags } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import { offerActiveSchema, offerFormSchema, offerIdSchema, toSaveOfferArgs } from "./schemas";

type RpcError = { code?: string; message: string; details?: string | null };

/** Field named in a save_offer error's JSON detail, for an inline message. */
function detailField(error: RpcError) {
  try {
    return (JSON.parse(error.details ?? "{}") as { field?: string; reason?: string }) ?? {};
  } catch {
    return {};
  }
}

function refreshOffers() {
  // Offer badges and the OfferBar read the offers tag; the admin list re-renders too.
  updateTag(cacheTags.offers);
  revalidateTag(cacheTags.offers, "max");
}

// Offers are owner/manager only (§11.3a). save_offer / delete_offer check the role again,
// and the S9.1 trigger audits every row they change.
const runSaveOffer = createAction(offerFormSchema, async (values) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const args = toSaveOfferArgs(values);
  const { data, error } = await supabase.rpc("save_offer", {
    ...args,
    // Generated types mark p_id as required; null creates a new offer.
    p_id: args.p_id as string,
    p_coupon: args.p_coupon ?? undefined,
  });
  if (error) {
    const { field } = detailField(error);
    if (error.code === "P0001" && error.message === "conflict" && field === "code") {
      return fail("conflict", { couponCode: ["codeTaken"] });
    }
    if (error.code === "P0001" && error.message === "validation" && field) {
      const key = field === "code" ? "couponCode" : field === "coupon" ? "maxUses" : field;
      return fail("validation", {
        [key]: [field === "coupon" ? "couponLimits" : "serverRejected"],
      });
    }
    const failure = rpcFailure(error);
    if (failure) return failure;
    throw error;
  }
  refreshOffers();
  return ok({ id: data });
});

export async function saveOffer(input: unknown) {
  return runSaveOffer(input);
}

const runDeleteOffer = createAction(offerIdSchema, async ({ offerId }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_offer", { p_id: offerId });
  if (error) {
    const failure = rpcFailure(error);
    if (failure) return failure;
    throw error;
  }
  refreshOffers();
  return ok({ done: true as const });
});

export async function deleteOffer(input: unknown) {
  return runDeleteOffer(input);
}

// Switching an offer on or off is a single-column change: the manager update policy allows it.
const runSetOfferActive = createAction(offerActiveSchema, async ({ offerId, isActive }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("offers")
    .update({ is_active: isActive })
    .eq("id", offerId)
    .select("id");
  if (error) throw error;
  if (!data.length) return fail("not_found");
  refreshOffers();
  return ok({ done: true as const });
});

export async function setOfferActive(input: unknown) {
  return runSetOfferActive(input);
}
