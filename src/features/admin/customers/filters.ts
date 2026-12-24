import { roleAtLeast, type StaffRole } from "@/features/admin/auth/rules";

/** Plan §8.12 segments. `vip` is the `vip` tag; `lapsed` is no order in 90 days. */
export const SEGMENTS = ["all", "new", "repeat", "lapsed", "vip", "blocked"] as const;
/** `spend` is for owner and manager only (§11.3a). */
export const CUSTOMER_SORTS = ["last", "orders", "spend"] as const;

export type Segment = (typeof SEGMENTS)[number];
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

export const LAPSED_DAYS = 90;
export const VIP_TAG = "vip";
export const PAGE_SIZE = 25;
export const MAX_LIMIT = 500;
const MAX_QUERY = 80;

/** Customer list state, kept in the URL so the back button restores the view (§11.6). */
export type CustomerFilters = {
  q: string;
  segment: Segment;
  sort: CustomerSort;
  limit: number;
};

export const EMPTY_CUSTOMER_FILTERS: CustomerFilters = {
  q: "",
  segment: "all",
  sort: "last",
  limit: PAGE_SIZE,
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** Whether a role may see spend figures, rankings and the spend sort (§11.3a). */
export function canSeeSpend(role: StaffRole): boolean {
  return roleAtLeast(role, "manager");
}

/** The sorts a role may pick. */
export function sortsFor(role: StaffRole): readonly CustomerSort[] {
  return canSeeSpend(role) ? CUSTOMER_SORTS : CUSTOMER_SORTS.filter((s) => s !== "spend");
}

/** URL → filters. A sort the role may not use falls back to the default. */
export function parseCustomerFilters(params: RawParams, role: StaffRole): CustomerFilters {
  const limit = Number.parseInt(first(params.limit), 10);
  const sort = oneOf(first(params.sort), sortsFor(role)) ?? "last";
  return {
    q: first(params.q).trim().slice(0, MAX_QUERY),
    segment: oneOf(first(params.segment), SEGMENTS) ?? "all",
    sort,
    limit: Number.isFinite(limit) ? Math.min(Math.max(limit, PAGE_SIZE), MAX_LIMIT) : PAGE_SIZE,
  };
}

/** The query string for a filter state; defaults are left out so links stay short. */
export function customerFiltersToSearch(filters: CustomerFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.segment !== "all") params.set("segment", filters.segment);
  if (filters.sort !== "last") params.set("sort", filters.sort);
  if (filters.limit !== PAGE_SIZE) params.set("limit", String(filters.limit));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** Earliest `last_order_at` that is not lapsed. */
export function lapsedBefore(now: Date = new Date()): Date {
  return new Date(now.getTime() - LAPSED_DAYS * 24 * 60 * 60 * 1000);
}

type SegmentInput = {
  orders_count: number;
  last_order_at: string | null;
  tags: string[];
  is_blocked: boolean;
};

/** Badges for a customer card: every segment the customer is in (not `all`). */
export function segmentsOf(customer: SegmentInput, now: Date = new Date()): Segment[] {
  const out: Segment[] = [];
  if (customer.is_blocked) out.push("blocked");
  if (customer.tags.includes(VIP_TAG)) out.push("vip");
  if (customer.orders_count === 1) out.push("new");
  if (customer.orders_count >= 2) out.push("repeat");
  if (customer.last_order_at && new Date(customer.last_order_at) < lapsedBefore(now)) {
    out.push("lapsed");
  }
  return out;
}
