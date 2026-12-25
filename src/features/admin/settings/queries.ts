import "server-only";
import { shopDateKey } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import {
  toShopLocal,
  type AreaValues,
  type BankValues,
  type CodFeeValues,
  type CourierHintValues,
  type DayValues,
  type EmergencyValues,
  type FreeDeliveryValues,
  type ShopInfoValues,
} from "./schemas";

// Staff session + RLS, never the public cache: the forms must start from the saved values.
// Each query returns the form values of its screen.

const rupees = (cents: number | null) => (cents === null ? "" : String(cents / 100));
const hhmm = (time: string | null) => time?.slice(0, 5) ?? "";
const local = (iso: string | null) => (iso ? toShopLocal(iso) : "");

export async function getHoursSettings(): Promise<{
  days: DayValues[];
  emergency: EmergencyValues;
}> {
  const supabase = await createClient();
  const [hours, settings] = await Promise.all([
    supabase.from("opening_hours").select("weekday, opens, closes, is_closed"),
    supabase.from("shop_settings").select("emergency_closed, emergency_message").single(),
  ]);
  if (hours.error) throw new QueryError("getHoursSettings.hours", hours.error);
  if (settings.error) throw new QueryError("getHoursSettings.settings", settings.error);
  return {
    // Monday first. A weekday without a row counts as closed, like get_shop_status().
    days: [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
      const row = hours.data.find((day) => day.weekday === weekday);
      return {
        weekday,
        isClosed: row?.is_closed ?? true,
        opens: hhmm(row?.opens ?? null),
        closes: hhmm(row?.closes ?? null),
      };
    }),
    emergency: {
      closed: settings.data.emergency_closed,
      message: settings.data.emergency_message ?? "",
    },
  };
}

/** Closures from today on; past ones no longer change anything. */
export async function listUpcomingClosures() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("closures")
    .select("id, date, reason, kind")
    .gte("date", shopDateKey())
    .order("date");
  if (error) throw new QueryError("listUpcomingClosures", error);
  return data;
}
export type AdminClosure = Awaited<ReturnType<typeof listUpcomingClosures>>[number];

export type AdminArea = Required<AreaValues>;

export async function getDeliverySettings(): Promise<{
  codFee: CodFeeValues;
  freeDelivery: FreeDeliveryValues;
  courierHint: CourierHintValues;
  areas: AdminArea[];
}> {
  const supabase = await createClient();
  const [settings, areas] = await Promise.all([
    supabase
      .from("shop_settings")
      .select(
        "courier_fee_hint, cod_fee_enabled, cod_fee_cents, cod_fee_waive_above_cents, cod_fee_waived_with_free_delivery, free_delivery_enabled, free_delivery_min_subtotal_cents, free_delivery_starts_at, free_delivery_ends_at, free_delivery_fulfilment, free_delivery_banner",
      )
      .single(),
    supabase
      .from("delivery_areas")
      .select(
        "id, name, local_delivery, cod_allowed, fee_cents, cod_fee_cents, free_delivery_eligible, sort, is_active",
      )
      .order("sort")
      .order("name"),
  ]);
  if (settings.error) throw new QueryError("getDeliverySettings.settings", settings.error);
  if (areas.error) throw new QueryError("getDeliverySettings.areas", areas.error);
  const row = settings.data;
  return {
    codFee: {
      enabled: row.cod_fee_enabled,
      amount: rupees(row.cod_fee_cents),
      waiveAbove: rupees(row.cod_fee_waive_above_cents),
      waivedWithFreeDelivery: row.cod_fee_waived_with_free_delivery,
    },
    freeDelivery: {
      enabled: row.free_delivery_enabled,
      minSubtotal: rupees(row.free_delivery_min_subtotal_cents),
      startsAt: local(row.free_delivery_starts_at),
      endsAt: local(row.free_delivery_ends_at),
      localDelivery: row.free_delivery_fulfilment.includes("local_delivery"),
      courier: row.free_delivery_fulfilment.includes("courier"),
      banner: row.free_delivery_banner ?? "",
    },
    courierHint: { hint: row.courier_fee_hint ?? "" },
    areas: areas.data.map((area) => ({
      id: area.id,
      name: area.name,
      localDelivery: area.local_delivery,
      codAllowed: area.cod_allowed,
      fee: rupees(area.fee_cents),
      codFee: rupees(area.cod_fee_cents),
      freeDeliveryEligible: area.free_delivery_eligible,
      sort: String(area.sort),
      isActive: area.is_active,
    })),
  };
}

export async function getShopSettings(): Promise<{ info: ShopInfoValues; bank: BankValues }> {
  const supabase = await createClient();
  const [settings, bank] = await Promise.all([
    supabase
      .from("shop_settings")
      .select(
        "shop_name, phone, whatsapp_number, email, address, reload_min_cents, reload_max_cents, quote_valid_days, unpaid_expiry_days, customer_retention_years",
      )
      .single(),
    supabase
      .from("bank_details")
      .select("bank_name, branch, account_name, account_number")
      .maybeSingle(),
  ]);
  if (settings.error) throw new QueryError("getShopSettings.settings", settings.error);
  if (bank.error) throw new QueryError("getShopSettings.bank", bank.error);
  const row = settings.data;
  return {
    info: {
      name: row.shop_name,
      phone: row.phone ? formatPhone(row.phone) : "",
      whatsapp: row.whatsapp_number ? formatPhone(row.whatsapp_number) : "",
      email: row.email ?? "",
      address: row.address ?? "",
      reloadMin: rupees(row.reload_min_cents),
      reloadMax: rupees(row.reload_max_cents),
      quoteValidDays: String(row.quote_valid_days),
      unpaidExpiryDays: String(row.unpaid_expiry_days),
      retentionYears: String(row.customer_retention_years),
    },
    bank: {
      bankName: bank.data?.bank_name ?? "",
      branch: bank.data?.branch ?? "",
      accountName: bank.data?.account_name ?? "",
      accountNumber: bank.data?.account_number ?? "",
    },
  };
}
