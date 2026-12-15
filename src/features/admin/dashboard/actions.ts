"use server";

import { updateTag } from "next/cache";
import { getActionStaff } from "@/features/admin/auth/session";
import { createAction, fail, ok } from "@/lib/action";
import { cacheTags } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { quickToggleSchema, type QuickToggleInput } from "./schemas";

type SettingsUpdate = Database["public"]["Tables"]["shop_settings"]["Update"];

const UPDATE: Record<QuickToggleInput["toggle"], (value: boolean) => SettingsUpdate> = {
  emergencyClosed: (value) => ({ emergency_closed: value }),
  freeDelivery: (value) => ({ free_delivery_enabled: value }),
  codFee: (value) => ({ cod_fee_enabled: value }),
};

/**
 * Dashboard quick switches (Plan §11.2a): emergency closed, free delivery, COD fee.
 * Owner and manager only (§11.3); the write uses the staff session, so RLS checks the role
 * again and the `audit_staff_write` trigger records who changed it.
 */
const runSetQuickToggle = createAction(quickToggleSchema, async ({ toggle, value }) => {
  const staff = await getActionStaff("manager");
  if (!staff) return fail("forbidden");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_settings")
    .update(UPDATE[toggle](value))
    .eq("singleton", true)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) return fail("forbidden"); // RLS let no row through

  // Customers must see the change on their next request (no stale shop status or banner).
  updateTag(cacheTags.shopInfo);
  updateTag(cacheTags.offers);
  return ok({ toggle, value });
});

export async function setQuickToggle(input: unknown) {
  return runSetQuickToggle(input);
}
