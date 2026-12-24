import { csvDownload } from "@/features/admin/catalog/csv";
import { formatInShopTime } from "@/lib/dates";

/** One row of the customer export, as the list query returns it. */
export type CustomerCsvRow = {
  name: string | null;
  phone_e164: string;
  whatsapp_phone: string | null;
  email: string | null;
  orders_count: number;
  completed_orders_count: number;
  cancelled_orders_count: number;
  lifetime_spend_cents?: number;
  largest_order_cents?: number;
  first_order_at: string | null;
  last_order_at: string | null;
  tags: string[];
  marketing_opt_in: boolean;
  is_blocked: boolean;
};

/**
 * Spreadsheet formula injection: a name typed at checkout such as `=HYPERLINK(…)` would run
 * when the file is opened. Text that starts with a formula character gets a leading `'`.
 * Phone numbers are written by us in E.164 (`+94…`), so they are left alone.
 */
export function safeText(value: string | null | undefined): string {
  const text = value ?? "";
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

const rupees = (cents: number | undefined) => (cents == null ? "" : (cents / 100).toFixed(2));
const day = (iso: string | null) => (iso ? formatInShopTime(iso, "yyyy-MM-dd") : "");

/**
 * UTF-8 with BOM so Excel opens Sinhala and Tamil names correctly (§11.5). Spend columns
 * are only written when `withSpend` (owner and manager; staff cannot export at all).
 */
export function customersCsv(rows: CustomerCsvRow[], withSpend: boolean, today: string) {
  const header = [
    "Name",
    "Phone",
    "WhatsApp",
    "Email",
    "Orders",
    "Completed",
    "Cancelled",
    ...(withSpend ? ["Lifetime spend (LKR)", "Largest order (LKR)"] : []),
    "First order",
    "Last order",
    "Tags",
    "Marketing opt-in",
    "Blocked",
  ];
  const body = rows.map((row) => [
    safeText(row.name),
    row.phone_e164,
    row.whatsapp_phone ?? "",
    safeText(row.email),
    row.orders_count,
    row.completed_orders_count,
    row.cancelled_orders_count,
    ...(withSpend ? [rupees(row.lifetime_spend_cents), rupees(row.largest_order_cents)] : []),
    day(row.first_order_at),
    day(row.last_order_at),
    row.tags.join(" "),
    row.marketing_opt_in ? "yes" : "no",
    row.is_blocked ? "yes" : "no",
  ]);
  return csvDownload(`customers-${today}`, header, body);
}
