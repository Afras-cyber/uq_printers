"use server";

import { updateTag } from "next/cache";
import { getActionStaff } from "@/features/admin/auth/session";
import { createAction, fail, ok } from "@/lib/action";
import { cacheTags } from "@/lib/cache-tags";
import { shopDateKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import {
  areaSchema,
  bankSchema,
  closureSchema,
  codFeeSchema,
  courierHintSchema,
  emergencySchema,
  freeDeliverySchema,
  hoursSchema,
  rowIdSchema,
  shopInfoSchema,
} from "./schemas";

// Every write uses the staff session: RLS (and the owner-only column guard on shop_settings)
// checks the role again, and the S9.1 trigger audits each changed row.
type SettingsUpdate = Database["public"]["Tables"]["shop_settings"]["Update"];
type Done = { done: true };

const UNIQUE_VIOLATION = "23505";
// "on delete restrict" reports 23503 up to Postgres 17 and 23001 from 18.
const STILL_REFERENCED = new Set(["23503", "23001"]);

/** Customers see the change on their next request: every public settings read has this tag. */
function saved() {
  updateTag(cacheTags.shopInfo);
  return ok<Done>({ done: true });
}

async function updateSettings(patch: SettingsUpdate) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_settings")
    .update(patch)
    .eq("singleton", true)
    .select("id");
  if (error) throw error;
  return data.length ? saved() : fail("forbidden"); // RLS let no row through
}

const runSaveHours = createAction(hoursSchema, async ({ days }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const { error } = await supabase.from("opening_hours").upsert(
    days.map((day) => ({
      weekday: day.weekday,
      is_closed: day.isClosed,
      opens: day.isClosed ? null : day.opens,
      closes: day.isClosed ? null : day.closes,
    })),
    { onConflict: "weekday" },
  );
  if (error) throw error;
  return saved();
});

export async function saveHours(input: unknown) {
  return runSaveHours(input);
}

const runSetEmergency = createAction(emergencySchema, async ({ closed, message }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateSettings({ emergency_closed: closed, emergency_message: message });
});

export async function setEmergencyClosed(input: unknown) {
  return runSetEmergency(input);
}

const runAddClosure = createAction(closureSchema, async (closure) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  if (closure.date < shopDateKey()) return fail("validation", { date: ["datePast"] });
  const supabase = await createClient();
  const { error } = await supabase.from("closures").insert(closure);
  if (error?.code === UNIQUE_VIOLATION) return fail("conflict", { date: ["dateTaken"] });
  if (error) throw error;
  return saved();
});

export async function addClosure(input: unknown) {
  return runAddClosure(input);
}

const runRemoveClosure = createAction(rowIdSchema, async ({ id }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase.from("closures").delete().eq("id", id).select("id");
  if (error) throw error;
  return data.length ? saved() : fail("not_found");
});

export async function removeClosure(input: unknown) {
  return runRemoveClosure(input);
}

const runSaveCodFee = createAction(codFeeSchema, async (values) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateSettings({
    cod_fee_enabled: values.enabled,
    cod_fee_cents: values.amount,
    cod_fee_waive_above_cents: values.waiveAbove,
    cod_fee_waived_with_free_delivery: values.waivedWithFreeDelivery,
  });
});

export async function saveCodFee(input: unknown) {
  return runSaveCodFee(input);
}

const runSaveFreeDelivery = createAction(freeDeliverySchema, async (values) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateSettings({
    free_delivery_enabled: values.enabled,
    free_delivery_min_subtotal_cents: values.minSubtotal,
    free_delivery_starts_at: values.startsAt,
    free_delivery_ends_at: values.endsAt,
    free_delivery_fulfilment: [
      ...(values.localDelivery ? (["local_delivery"] as const) : []),
      ...(values.courier ? (["courier"] as const) : []),
    ],
    free_delivery_banner: values.banner,
  });
});

export async function saveFreeDelivery(input: unknown) {
  return runSaveFreeDelivery(input);
}

const runSaveCourierHint = createAction(courierHintSchema, async ({ hint }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  return updateSettings({ courier_fee_hint: hint });
});

export async function saveCourierHint(input: unknown) {
  return runSaveCourierHint(input);
}

const runSaveArea = createAction(areaSchema, async (area) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const row = {
    name: area.name,
    local_delivery: area.localDelivery,
    cod_allowed: area.codAllowed,
    fee_cents: area.fee,
    cod_fee_cents: area.codFee,
    free_delivery_eligible: area.freeDeliveryEligible,
    sort: area.sort,
    is_active: area.isActive,
  };
  const supabase = await createClient();
  const table = supabase.from("delivery_areas");
  const { data, error } = await (
    area.id ? table.update(row).eq("id", area.id) : table.insert(row)
  ).select("id");
  if (error?.code === UNIQUE_VIOLATION) return fail("conflict", { name: ["nameTaken"] });
  if (error) throw error;
  return data.length ? saved() : fail("not_found");
});

export async function saveDeliveryArea(input: unknown) {
  return runSaveArea(input);
}

const runDeleteArea = createAction(rowIdSchema, async ({ id }) => {
  if (!(await getActionStaff("manager"))) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase.from("delivery_areas").delete().eq("id", id).select("id");
  if (error?.code && STILL_REFERENCED.has(error.code)) {
    return fail("conflict", { form: ["areaInUse"] });
  }
  if (error) throw error;
  return data.length ? saved() : fail("not_found");
});

export async function deleteDeliveryArea(input: unknown) {
  return runDeleteArea(input);
}

const runSaveShopInfo = createAction(shopInfoSchema, async (values) => {
  if (!(await getActionStaff("owner"))) return fail("forbidden");
  return updateSettings({
    shop_name: values.name,
    phone: values.phone,
    whatsapp_number: values.whatsapp,
    email: values.email,
    address: values.address,
    reload_min_cents: values.reloadMin,
    reload_max_cents: values.reloadMax,
    quote_valid_days: values.quoteValidDays,
    unpaid_expiry_days: values.unpaidExpiryDays,
    customer_retention_years: values.retentionYears,
  });
});

export async function saveShopInfo(input: unknown) {
  return runSaveShopInfo(input);
}

const runSaveBank = createAction(bankSchema, async (values) => {
  if (!(await getActionStaff("owner"))) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bank_details")
    .upsert(
      {
        singleton: true,
        bank_name: values.bankName,
        branch: values.branch,
        account_name: values.accountName,
        account_number: values.accountNumber,
      },
      { onConflict: "singleton" },
    )
    .select("id");
  if (error) throw error;
  return data.length ? saved() : fail("forbidden");
});

export async function saveBankDetails(input: unknown) {
  return runSaveBank(input);
}
