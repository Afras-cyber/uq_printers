import { z } from "zod";
import type { Database } from "@/types/database";
import { shopClosedReasons, type OpeningHours, type ShopInfo, type ShopStatus } from "./types";

type Tables = Database["public"]["Tables"];
export type ShopSettingsRow = Pick<
  Tables["shop_settings"]["Row"],
  | "shop_name"
  | "phone"
  | "whatsapp_number"
  | "email"
  | "address"
  | "courier_fee_hint"
  | "quote_valid_days"
  | "unpaid_expiry_days"
  | "customer_retention_years"
  | "reload_min_cents"
  | "reload_max_cents"
>;
export type OpeningHoursRow = Pick<
  Tables["opening_hours"]["Row"],
  "weekday" | "opens" | "closes" | "is_closed"
>;
export type ClosureRow = Pick<Tables["closures"]["Row"], "date" | "reason" | "kind">;

// The generated RPC type marks every column non-null; the function returns nulls, so parse.
const shopStatusRowSchema = z.discriminatedUnion("is_open", [
  z.object({ is_open: z.literal(true), reason: z.literal("open"), closes_at: z.string() }),
  z.object({
    is_open: z.literal(false),
    reason: z.enum(shopClosedReasons),
    message: z.string().nullable(),
    next_open_at: z.string().nullable(),
  }),
]);

export function toShopStatus(row: unknown): ShopStatus {
  const parsed = shopStatusRowSchema.parse(row);
  return parsed.is_open
    ? { isOpen: true, reason: "open", closesAt: parsed.closes_at }
    : {
        isOpen: false,
        reason: parsed.reason,
        message: parsed.message,
        nextOpenAt: parsed.next_open_at,
      };
}

// Postgres `time` ("08:30:00") → "08:30".
const toHHmm = (time: string | null) => (time ? time.slice(0, 5) : null);

export function toOpeningHours(rows: OpeningHoursRow[]): OpeningHours[] {
  return Array.from({ length: 7 }, (_, weekday) => {
    const row = rows.find((r) => r.weekday === weekday);
    // A weekday without a row is treated as closed, matching get_shop_status().
    if (!row || row.is_closed) return { weekday, isClosed: true, opens: null, closes: null };
    return { weekday, isClosed: false, opens: toHHmm(row.opens), closes: toHHmm(row.closes) };
  });
}

export function toShopInfo(
  settings: ShopSettingsRow | null,
  hours: OpeningHoursRow[],
  closures: ClosureRow[],
): ShopInfo {
  return {
    name: settings?.shop_name ?? "Unique Printers",
    phone: settings?.phone ?? null,
    whatsappNumber: settings?.whatsapp_number ?? null,
    email: settings?.email ?? null,
    address: settings?.address ?? null,
    courierFeeHint: settings?.courier_fee_hint ?? null,
    // Column defaults from the settings migration, used only if the row is missing.
    quoteValidDays: settings?.quote_valid_days ?? 7,
    unpaidExpiryDays: settings?.unpaid_expiry_days ?? 3,
    customerRetentionYears: settings?.customer_retention_years ?? 3,
    reloadMinCents: settings?.reload_min_cents ?? 5000,
    reloadMaxCents: settings?.reload_max_cents ?? 500000,
    hours: toOpeningHours(hours),
    upcomingClosures: closures.map(({ date, reason, kind }) => ({ date, reason, kind })),
  };
}
