import { addDays } from "date-fns";
import { shopDayStart } from "@/features/admin/dashboard/metrics";
import { normalizePhone } from "@/lib/phone";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type OrderStatus = Enums["order_status"];
export type OrderKind = Enums["order_kind"];
export type Fulfilment = Enums["fulfilment"];
export type PaymentMethod = Enums["payment_method"];

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "received",
  "quote_ready",
  "quote_accepted",
  "awaiting_payment",
  "payment_review",
  "payment_confirmed",
  "confirmed",
  "proofing",
  "printing",
  "packing",
  "ready",
  "dispatched",
  "delivered",
  "completed",
  "cancelled",
  "declined",
  "expired",
];
export const ORDER_KINDS: readonly OrderKind[] = ["shop", "quote", "reload"];
export const FULFILMENTS: readonly Fulfilment[] = ["pickup", "local_delivery", "courier"];
export const PAYMENT_METHODS: readonly PaymentMethod[] = ["cod", "bank_transfer"];
export const PLACED_RANGES = ["today", "7d", "30d"] as const;
export const SORTS = ["newest", "oldest", "total"] as const;

export type PlacedRange = (typeof PLACED_RANGES)[number];
export type OrderSort = (typeof SORTS)[number];

/** Orders list state, kept in the URL so the back button restores the view (Plan §11.6). */
export type OrderFilters = {
  q: string;
  status: OrderStatus[];
  kind: OrderKind[];
  fulfilment: Fulfilment[];
  payment: PaymentMethod[];
  placed: PlacedRange | null;
  sort: OrderSort;
  limit: number;
};

export const PAGE_SIZE = 25;
export const MAX_LIMIT = 500;
const MAX_QUERY = 80;

export const EMPTY_FILTERS: OrderFilters = {
  q: "",
  status: [],
  kind: [],
  fulfilment: [],
  payment: [],
  placed: null,
  sort: "newest",
  limit: PAGE_SIZE,
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

/** Comma list (`status=received,ready`) or repeated params; unknown values are dropped. */
function list<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T[] {
  const parts = (Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(","));
  return allowed.filter((option) => parts.includes(option));
}

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseOrderFilters(params: RawParams): OrderFilters {
  const limit = Number.parseInt(first(params.limit), 10);
  return {
    q: first(params.q).trim().slice(0, MAX_QUERY),
    status: list(params.status, ORDER_STATUSES),
    kind: list(params.kind, ORDER_KINDS),
    fulfilment: list(params.fulfilment, FULFILMENTS),
    payment: list(params.payment, PAYMENT_METHODS),
    placed: oneOf(first(params.placed), PLACED_RANGES),
    sort: oneOf(first(params.sort), SORTS) ?? "newest",
    limit: Number.isFinite(limit) ? Math.min(Math.max(limit, PAGE_SIZE), MAX_LIMIT) : PAGE_SIZE,
  };
}

/** The query string for a filter state; defaults are left out so links stay short. */
export function filtersToSearch(filters: OrderFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status.length) params.set("status", filters.status.join(","));
  if (filters.kind.length) params.set("kind", filters.kind.join(","));
  if (filters.fulfilment.length) params.set("fulfilment", filters.fulfilment.join(","));
  if (filters.payment.length) params.set("payment", filters.payment.join(","));
  if (filters.placed) params.set("placed", filters.placed);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.limit !== PAGE_SIZE) params.set("limit", String(filters.limit));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** How many filters (not search or sort) are on, for the "Filters (2)" button. */
export function activeFilterCount(filters: OrderFilters): number {
  return (
    filters.status.length +
    filters.kind.length +
    filters.fulfilment.length +
    filters.payment.length +
    (filters.placed ? 1 : 0)
  );
}

/** Earliest `placed_at` for a range, counted from the shop's midnight (Asia/Colombo). */
export function placedSince(range: PlacedRange, now: Date = new Date()): Date {
  const today = shopDayStart(now);
  if (range === "today") return today;
  return addDays(today, range === "7d" ? -6 : -29);
}

/** What the search box matches: an order code, a phone number, or a name. */
export type OrderSearch =
  | { by: "code"; value: string }
  | { by: "phone"; value: string }
  | { by: "name"; value: string }
  | null;

export function parseOrderSearch(q: string): OrderSearch {
  const text = q.trim();
  if (!text) return null;
  const code = /^(?:up-?)?(\d{3,9})$/i.exec(text.replace(/\s+/g, ""));
  if (code) return { by: "code", value: `UP-${code[1]}` };
  if (/^[+\d][\d\s-]{6,}$/.test(text)) {
    const phone = normalizePhone(text);
    if (phone) return { by: "phone", value: phone };
  }
  // PostgREST `ilike` pattern: drop wildcard and list characters so input stays literal.
  const name = text
    .replace(/[%_*,()\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return name ? { by: "name", value: name } : null;
}

/** Built-in saved filters (Plan §11.2: "To pack today", "Slips to review"). */
export const PRESETS = [
  { key: "new", filters: { status: ["received"], kind: ["shop", "reload"] } },
  { key: "slips", filters: { status: ["payment_review"] } },
  {
    key: "toPack",
    filters: { status: ["payment_confirmed", "confirmed", "proofing", "printing", "packing"] },
  },
  { key: "pickup", filters: { status: ["ready"], fulfilment: ["pickup"] } },
  { key: "unpaid", filters: { status: ["awaiting_payment"] } },
  { key: "today", filters: { placed: "today" } },
] as const satisfies readonly { key: string; filters: Partial<OrderFilters> }[];

export type PresetKey = (typeof PRESETS)[number]["key"];

export function presetFilters(key: PresetKey): OrderFilters {
  const preset = PRESETS.find((p) => p.key === key);
  return { ...EMPTY_FILTERS, ...(preset?.filters as Partial<OrderFilters>) };
}

/** Same filters (ignoring page size), e.g. to highlight the active preset. */
export function sameFilters(a: OrderFilters, b: OrderFilters): boolean {
  return (
    filtersToSearch({ ...a, limit: PAGE_SIZE }) === filtersToSearch({ ...b, limit: PAGE_SIZE })
  );
}
