"use server";

import type { StaffRole } from "@/features/admin/auth/rules";
import { getActionStaff, type Staff } from "@/features/admin/auth/session";
import { createAction, fail, ok, rpcFailure, type ActionResult } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import {
  courierFeeSchema,
  orderFeesSchema,
  orderMessageSchema,
  orderNoteSchema,
  reviewPaymentSchema,
  setOrderStatusSchema,
} from "./schemas";

type Client = Awaited<ReturnType<typeof createClient>>;
type Done = ActionResult<{ done: true }>;

/**
 * Every order action runs as the signed-in staff member (Plan §9 "Admin actions"): the S10.1
 * RPCs and the RLS insert policies check the role again and write the audit log. The page
 * re-reads the order afterwards (router.refresh), so actions only report success.
 */
async function asStaff(
  minRole: StaffRole,
  run: (
    supabase: Client,
    staff: Staff,
  ) => PromiseLike<{ error: { code?: string; message: string } | null }>,
): Promise<Done> {
  const staff = await getActionStaff(minRole);
  if (!staff) return fail("forbidden");
  const { error } = await run(await createClient(), staff);
  if (error) {
    const failure = rpcFailure(error);
    if (failure) return failure;
    throw error;
  }
  return ok({ done: true });
}

const runSetOrderStatus = createAction(setOrderStatusSchema, (input) =>
  asStaff("staff", (supabase) =>
    supabase.rpc("set_order_status", {
      p_order_id: input.orderId,
      p_to_status: input.to,
      p_note: input.note || undefined,
      p_courier_name: input.courierName || undefined,
      p_tracking_number: input.trackingNumber || undefined,
    }),
  ),
);

const runSetCourierFee = createAction(courierFeeSchema, (input) =>
  asStaff("staff", (supabase) =>
    supabase.rpc("set_courier_fee", { p_order_id: input.orderId, p_fee_cents: input.fee }),
  ),
);

const runSetOrderFees = createAction(orderFeesSchema, (input) =>
  asStaff("manager", (supabase) =>
    supabase.rpc("set_order_fees", {
      p_order_id: input.orderId,
      p_delivery_fee_cents: input.deliveryFee,
      p_cod_fee_cents: input.codFee,
      p_reason: input.reason,
    }),
  ),
);

const runReviewPayment = createAction(reviewPaymentSchema, (input) =>
  asStaff("staff", (supabase) =>
    supabase.rpc("review_payment", {
      p_payment_id: input.paymentId,
      p_approve: input.approve,
      p_reason: input.approve ? undefined : input.reason,
    }),
  ),
);

const runAddOrderMessage = createAction(orderMessageSchema, (input) =>
  asStaff("staff", (supabase, staff) =>
    supabase
      .from("order_messages")
      .insert({ order_id: input.orderId, body: input.body, from_staff: true, staff_id: staff.id }),
  ),
);

const runAddOrderNote = createAction(orderNoteSchema, (input) =>
  asStaff("staff", (supabase, staff) =>
    supabase
      .from("order_notes")
      .insert({ order_id: input.orderId, body: input.body, staff_id: staff.id }),
  ),
);

export async function setOrderStatus(input: unknown) {
  return runSetOrderStatus(input);
}
export async function setCourierFee(input: unknown) {
  return runSetCourierFee(input);
}
export async function setOrderFees(input: unknown) {
  return runSetOrderFees(input);
}
export async function reviewPayment(input: unknown) {
  return runReviewPayment(input);
}
export async function addOrderMessage(input: unknown) {
  return runAddOrderMessage(input);
}
export async function addOrderNote(input: unknown) {
  return runAddOrderNote(input);
}
