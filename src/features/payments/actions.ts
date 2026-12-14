"use server";

import { createAction, fail, ok, rpcFailure, type ActionResult } from "@/lib/action";
import { rateLimitByIp } from "@/lib/action-guards";
import { hasOrderAccess } from "@/lib/cookies";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseOrderView } from "@/features/tracking/view";
import { attachUploads } from "@/features/uploads/server";
import { attachPaymentSlipSchema } from "./schemas";

// A slip or two per order, plus retries after a rejected file.
const slipsPerWindow = rateLimitByIp({ scope: "payment_slip", limit: 10, windowSeconds: 900 });

const runAttachPaymentSlip = createAction(
  attachPaymentSlipSchema,
  async ({ code, fileId, fileName }): Promise<ActionResult<{ code: string; status: string }>> => {
    if (!(await hasOrderAccess(code))) return fail("forbidden");
    const db = createAdminClient();

    // Check first, so a slip is never moved onto an order that cannot take one.
    const view = await db.rpc("order_view", { p_code: code });
    if (view.error) {
      const failure = rpcFailure(view.error);
      if (failure) return failure;
      throw view.error;
    }
    if (!parseOrderView(view.data).canUploadSlip) return fail("conflict");

    const order = await db.from("orders").select("id").eq("code", code).single();
    if (order.error) throw order.error;

    // Plan §8.10 step 3: re-check the file, move it to orders/<id>/ and record it.
    const [orderFileId] = await attachUploads(order.data.id, "slip", [
      { fileId, originalName: fileName },
    ]);
    if (!orderFileId) return fail("validation", { fileId: ["uploads.errors.content"] });

    const { error } = await db.rpc("attach_slip", {
      p_code: code,
      p_order_file_id: orderFileId,
    });
    if (error) {
      const failure = rpcFailure(error);
      if (failure) return failure;
      throw error;
    }
    return ok({ code, status: "payment_review" });
  },
  { guards: [slipsPerWindow] },
);

/** Plan §9 `attachPaymentSlip`: cookie → checked slip upload → RPC `attach_slip`. */
export async function attachPaymentSlip(input: unknown) {
  return runAttachPaymentSlip(input);
}
