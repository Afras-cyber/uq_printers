import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import type { Json } from "@/types/database";

export type Change = { field: string; from: string | null; to: string | null };
export type Described = {
  /** A name to recognise the row by, when the entry holds one. */
  label: string | null;
  redacted: boolean;
  changes: Change[];
};

type Row = { [key: string]: Json | undefined };

const HIDDEN = new Set(["id", "created_at", "updated_at", "singleton"]);
const LABEL_KEYS = ["code", "name", "title", "bank_name", "date"];
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const MAX_VALUE = 200;

const isRow = (value: Json | undefined): value is Row =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isChange = (value: Json | undefined): value is Row =>
  isRow(value) && Object.keys(value).every((key) => key === "from" || key === "to");

/** Column name → words: "delivery_fee_cents" → "delivery fee". */
export const fieldLabel = (field: string) => field.replace(/_cents$/, "").replaceAll("_", " ");

/** A stored value as text; null for an empty one. */
export function formatValue(field: string, value: Json | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && field.endsWith("_cents") && Number.isSafeInteger(value)) {
    return formatLKR(value);
  }
  if (typeof value === "string" && TIMESTAMP.test(value) && !Number.isNaN(Date.parse(value))) {
    return formatInShopTime(value, "d MMM yyyy, h:mm a");
  }
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
}

const labelOf = (row: Row) => {
  const key = LABEL_KEYS.find((candidate) => typeof row[candidate] === "string");
  return key ? (row[key] as string) : null;
};

/**
 * Reads the shapes `audit_log.diff` can have (S9.1): `{new: row}`, `{old: row}`,
 * `{column: {from, to}}`, `{redacted: true}` and the free-form details of the staff RPCs.
 */
export function describeDiff(diff: Json): Described {
  if (!isRow(diff)) return { label: null, redacted: false, changes: [] };
  if (diff.redacted === true) return { label: null, redacted: true, changes: [] };

  const added = isRow(diff.new) ? diff.new : null;
  const removed = isRow(diff.old) ? diff.old : null;
  const row = added ?? removed ?? diff;
  const changes = Object.entries(row).flatMap(([field, value]): Change[] => {
    if (HIDDEN.has(field)) return [];
    if (row === diff && isChange(value)) {
      return [{ field, from: formatValue(field, value.from), to: formatValue(field, value.to) }];
    }
    const text = formatValue(field, value);
    if (text === null) return [];
    return [removed ? { field, from: text, to: null } : { field, from: null, to: text }];
  });
  return { label: labelOf(row), redacted: false, changes };
}

const PAGES: Record<string, string> = {
  orders: "/admin/orders",
  customers: "/admin/customers",
  products: "/admin/products",
  gallery_designs: "/admin/gallery",
  offers: "/admin/offers",
};

/** The admin page of the changed row, if it has one and the row still exists. */
export function rowHref(action: string, table: string | null, rowId: string | null) {
  const base = table ? PAGES[table] : undefined;
  if (!base || !rowId || action === "delete" || action === "customer.anonymize") return null;
  return `${base}/${rowId}`;
}
