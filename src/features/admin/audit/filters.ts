/** Parts of the shop an entry can belong to, by the table it changed. */
export const AREA_TABLES = {
  orders: ["orders", "quotes", "payments"],
  customers: ["customers", "customer_notes"],
  catalogue: ["products", "product_images", "categories", "services"],
  gallery: ["gallery_designs", "design_images"],
  offers: ["offers", "offer_targets", "coupons"],
  settings: ["shop_settings", "opening_hours", "closures", "delivery_areas", "bank_details"],
  staff: ["staff_profiles"],
} as const;
export type AuditArea = keyof typeof AREA_TABLES;
export const AUDIT_AREAS = Object.keys(AREA_TABLES) as AuditArea[];

export const PAGE_SIZE = 50;
export const MAX_LIMIT = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Kept in the URL, so the back button restores the view (§11.6). Dates are Colombo days. */
export type AuditFilters = {
  actor: string;
  area: AuditArea | "";
  from: string;
  to: string;
  limit: number;
};

type RawParams = Record<string, string | string[] | undefined>;

export function parseAuditFilters(params: RawParams): AuditFilters {
  const get = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  const date = (value: string) =>
    DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ? value : "";
  const area = get("area");
  const limit = Number.parseInt(get("limit"), 10);
  return {
    actor: UUID.test(get("actor")) ? get("actor") : "",
    area: AUDIT_AREAS.find((known) => known === area) ?? "",
    from: date(get("from")),
    to: date(get("to")),
    limit: Number.isFinite(limit) ? Math.min(Math.max(limit, PAGE_SIZE), MAX_LIMIT) : PAGE_SIZE,
  };
}

export function auditFiltersToSearch(filters: AuditFilters): string {
  const params = new URLSearchParams();
  for (const key of ["actor", "area", "from", "to"] as const) {
    if (filters[key]) params.set(key, filters[key]);
  }
  if (filters.limit !== PAGE_SIZE) params.set("limit", String(filters.limit));
  const search = params.toString();
  return search ? `?${search}` : "";
}
