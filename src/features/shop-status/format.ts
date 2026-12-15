import type { getFormatter } from "next-intl/server";

type Formatter = Awaited<ReturnType<typeof getFormatter>>;

// Fixed UTC dates, formatted in UTC, turn a weekday index or "HH:mm" into localized text.
const SUNDAY = Date.UTC(2026, 0, 4);

export function formatWeekday(format: Formatter, weekday: number, style: "short" | "long") {
  return format.dateTime(new Date(SUNDAY + weekday * 86_400_000), {
    weekday: style,
    timeZone: "UTC",
  });
}

/** "18:30" → "6:30 PM". */
export function formatClockTime(format: Formatter, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return format.dateTime(new Date(SUNDAY + (h * 60 + m) * 60_000), {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

/** "Friday" or "Friday and Sunday"; empty when the shop has no weekly closed day. */
export function formatClosedDays(format: Formatter, closedDays: number[]) {
  return format.list(closedDays.map((d) => formatWeekday(format, d, "long")));
}
