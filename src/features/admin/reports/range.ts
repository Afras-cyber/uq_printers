import { shopDateKey } from "@/lib/dates";

export const RANGES = ["month", "last-month", "90d", "year", "all"] as const;
export type ReportRange = (typeof RANGES)[number];
export const TOP_ORDERS = ["spend", "orders"] as const;
export type TopOrder = (typeof TOP_ORDERS)[number];

type RawParams = Record<string, string | string[] | undefined>;

/** Kept in the URL (§11.6): `?range=year&by=orders`; the defaults are left out. */
export function parseReportParams(params: RawParams): { range: ReportRange; by: TopOrder } {
  return {
    range: RANGES.find((range) => range === params.range) ?? "month",
    by: TOP_ORDERS.find((by) => by === params.by) ?? "spend",
  };
}

export function reportHref(path: string, range: ReportRange, by: TopOrder = "spend") {
  const params = new URLSearchParams();
  if (range !== "month") params.set("range", range);
  if (by !== "spend") params.set("by", by);
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

/** First and last Colombo day of a range, both inclusive; `from` is null for all time. */
export function rangeDates(range: ReportRange, now: Date = new Date()) {
  const to = shopDateKey(now);
  const [year, month, day] = to.split("-").map(Number) as [number, number, number];
  const key = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  switch (range) {
    case "month":
      return { from: key(year, month, 1), to };
    case "last-month":
      return { from: key(year, month - 1, 1), to: key(year, month, 0) };
    case "90d":
      return { from: key(year, month, day - 89), to };
    case "year":
      return { from: key(year, 1, 1), to };
    case "all":
      return { from: null, to };
  }
}
