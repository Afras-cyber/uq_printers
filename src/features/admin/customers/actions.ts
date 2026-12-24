"use server";

import { recordAudit } from "@/features/admin/auth/audit";
import { getActionStaff } from "@/features/admin/auth/session";
import { createAction, fail, ok, rpcFailure } from "@/lib/action";
import { shopDateKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { customersCsv } from "./csv";
import { exportCustomers, findCustomerByPhone } from "./queries";
import {
  blockSchema,
  customerIdSchema,
  exportSchema,
  mergeLookupSchema,
  mergeSchema,
  noteSchema,
  tagsSchema,
  whatsappSchema,
} from "./schemas";

type RpcError = { code?: string; message: string; details?: string | null };
type Done = { done: true };

function detailReason(error: RpcError): string | undefined {
  try {
    return (JSON.parse(error.details ?? "{}") as { reason?: string }).reason;
  } catch {
    return undefined;
  }
}

type CustomerPatch = {
  tags?: string[];
  is_blocked?: boolean;
  blocked_reason?: string | null;
  whatsapp_phone?: string | null;
};

/**
 * Tags, block and the WhatsApp number are column updates under the owner/manager update
 * policy; the S9.1 trigger audits them. Anonymised customers are never edited.
 */
async function updateCustomer(customerId: string, patch: CustomerPatch) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .update(patch)
    .eq("id", customerId)
    .is("anonymized_at", null)
    .select("id");
  if (error) throw error;
  return data.length ? ok<Done>({ done: true }) : fail("not_found");
}

// Any staff member adds notes, as themselves (insert policy: staff_id = current staff).
const runAddNote = createAction(noteSchema, async ({ customerId, body }) => {
  const staff = await getActionStaff("staff");
  if (!staff) return fail("forbidden");
  const supabase = await createClient();
  const { error } = await supabase
    .from("customer_notes")
    .insert({ customer_id: customerId, staff_id: staff.id, body });
  if (error?.code === "23503") return fail("not_found");
  if (error) throw error;
  return ok<Done>({ done: true });
});

export async function addCustomerNote(input: unknown) {
  return runAddNote(input);
}

const runSetTags = createAction(tagsSchema, async ({ customerId, tags }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateCustomer(customerId, { tags });
});

export async function setCustomerTags(input: unknown) {
  return runSetTags(input);
}

// blockCustomer / unblockCustomer (§9): place_order and the quote/reload RPCs then refuse
// the number with a generic message.
const runSetBlocked = createAction(blockSchema, async ({ customerId, blocked, reason }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateCustomer(customerId, {
    is_blocked: blocked,
    blocked_reason: blocked ? (reason ?? null) : null,
  });
});

export async function setCustomerBlocked(input: unknown) {
  return runSetBlocked(input);
}

const runSetWhatsapp = createAction(whatsappSchema, async ({ customerId, phone }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateCustomer(customerId, { whatsapp_phone: phone });
});

export async function setCustomerWhatsapp(input: unknown) {
  return runSetWhatsapp(input);
}

/** Step 1 of a merge: who has this number? Shown to the manager before anything changes. */
const runFindMerge = createAction(mergeLookupSchema, async ({ customerId, phone }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const match = await findCustomerByPhone(phone, customerId);
  if (!match) return fail("not_found", { phone: ["customerNotFound"] });
  return ok(match);
});

export async function findMergeCandidate(input: unknown) {
  return runFindMerge(input);
}

// merge_customers checks the role again, moves orders and notes, and writes the audit entry.
const runMerge = createAction(mergeSchema, async ({ customerId, mergeId }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("merge_customers", {
    p_keep_id: customerId,
    p_merge_id: mergeId,
  });
  if (error) {
    const failure = rpcFailure(error);
    if (failure) return failure;
    throw error;
  }
  return ok(data as { id: string; orders_moved: number });
});

export async function mergeCustomers(input: unknown) {
  return runMerge(input);
}

// Owner only (§11.3a). The RPC refuses while an order is open (reason `open_orders`).
const runAnonymize = createAction(customerIdSchema, async ({ customerId }) => {
  if (!(await getActionStaff("owner"))) return fail("forbidden");
  const supabase = await createClient();
  const { error } = await supabase.rpc("anonymize_customer", { p_id: customerId });
  if (error) {
    if (error.code === "P0001" && error.message === "conflict") {
      return fail("conflict", { reason: [detailReason(error) ?? "conflict"] });
    }
    const failure = rpcFailure(error);
    if (failure) return failure;
    throw error;
  }
  return ok<Done>({ done: true });
});

export async function anonymizeCustomer(input: unknown) {
  return runAnonymize(input);
}

// exportCustomersCsv (§9): owner and manager; every export is audited (§7 Privacy), with the
// filters and row count only, never the rows themselves.
const runExport = createAction(exportSchema, async (filters) => {
  const staff = await getActionStaff("manager");
  if (!staff) return fail("forbidden");
  const { rows, total } = await exportCustomers(filters, staff.role);
  await recordAudit(staff, {
    action: "customers.export",
    table: "customers",
    diff: { ...filters, rows: rows.length, total },
  });
  const file = customersCsv(rows, true, shopDateKey());
  return ok({ name: file.name, content: file.download, truncated: rows.length < total });
});

export async function exportCustomersCsv(input: unknown) {
  return runExport(input);
}
