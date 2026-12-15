import "server-only";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import { QUOTE_TABS, type QuoteTab } from "./tabs";

const STATUS_BY_TAB = {
  new: "received",
  sent: "quote_ready",
  accepted: "quote_accepted",
} as const satisfies Record<QuoteTab, string>;

const MAX_ROWS = 100;

export type QuoteQueueRow = {
  id: string;
  code: string;
  name: string;
  placedAt: string;
  fulfilment: "pickup" | "local_delivery" | "courier" | null;
  service: string;
  spec: [string, string][];
  validUntil: string | null;
  totalCents: number;
};

const specEntries = (spec: unknown): [string, string][] =>
  spec && typeof spec === "object" && !Array.isArray(spec)
    ? Object.entries(spec)
        .filter(([, v]) => typeof v === "string" || typeof v === "number")
        .map(([k, v]) => [k, String(v)])
    : [];

/**
 * /admin/quotes (Plan §8.3): requests to price (oldest first), quotes sent and waiting for the
 * customer (soonest to expire first) and accepted quotes waiting for payment. Staff session.
 */
export async function listQuoteQueue(tab: QuoteTab) {
  const supabase = await createClient();
  const counts = Promise.all(
    QUOTE_TABS.map((key) =>
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("kind", "quote")
        .eq("status", STATUS_BY_TAB[key]),
    ),
  );
  const query = supabase
    .from("orders")
    .select(
      "id, code, name, placed_at, fulfilment, total_cents, quotes!inner ( spec, valid_until, service_slug, services ( name ) )",
    )
    .eq("kind", "quote")
    .eq("status", STATUS_BY_TAB[tab])
    .order("placed_at", { ascending: true });

  const [result, countResults] = await Promise.all([query.limit(MAX_ROWS), counts]);
  if (result.error) throw new QueryError("listQuoteQueue", result.error);
  const failed = countResults.find((r) => r.error);
  if (failed?.error) throw new QueryError("listQuoteQueue.count", failed.error);

  const rows: QuoteQueueRow[] = result.data.map((o) => ({
    id: o.id,
    code: o.code,
    name: o.name,
    placedAt: o.placed_at,
    fulfilment: o.fulfilment,
    service: o.quotes.services?.name ?? o.quotes.service_slug,
    spec: specEntries(o.quotes.spec),
    validUntil: o.quotes.valid_until,
    totalCents: o.total_cents,
  }));
  // Sent quotes: soonest to expire first (PostgREST cannot order parents by an embedded column).
  if (tab === "sent") rows.sort((a, b) => (a.validUntil ?? "").localeCompare(b.validUntil ?? ""));

  const countByTab = Object.fromEntries(
    QUOTE_TABS.map((key, i) => [key, countResults[i]?.count ?? 0]),
  ) as Record<QuoteTab, number>;
  return { rows, counts: countByTab };
}
