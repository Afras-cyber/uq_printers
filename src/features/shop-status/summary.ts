import { shopDateKey } from "@/lib/dates";
import type { OpeningHours } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whether the next opening falls today or tomorrow in Colombo (no DST there, so +24 h is safe). */
export function nextOpenDay(nextOpenAt: string, now: Date): "today" | "tomorrow" | "later" {
  const day = shopDateKey(nextOpenAt);
  if (day === shopDateKey(now)) return "today";
  if (day === shopDateKey(new Date(now.getTime() + DAY_MS))) return "tomorrow";
  return "later";
}

export type HoursRange = { from: number; to: number; opens: string; closes: string };

/**
 * Groups the week into runs of consecutive open days with the same hours, starting the day
 * after a closed day: Friday closed → "Sat – Thu · 08:30 – 18:30" instead of two ranges.
 */
export function summarizeHours(hours: OpeningHours[]): {
  ranges: HoursRange[];
  closedDays: number[];
} {
  const byDay = (weekday: number) => hours.find((h) => h.weekday === weekday);
  const isOpen = (weekday: number) => {
    const day = byDay(weekday);
    return !!day && !day.isClosed && !!day.opens && !!day.closes;
  };
  const firstClosed = [0, 1, 2, 3, 4, 5, 6].find((d) => !isOpen(d));
  // Everything open: start the week on Monday.
  const start = firstClosed === undefined ? 1 : (firstClosed + 1) % 7;

  const ranges: HoursRange[] = [];
  const closedDays: number[] = [];
  for (let i = 0; i < 7; i++) {
    const weekday = (start + i) % 7;
    const day = byDay(weekday);
    if (!isOpen(weekday) || !day?.opens || !day.closes) {
      closedDays.push(weekday);
      continue;
    }
    const last = ranges.at(-1);
    const continues =
      last &&
      (last.to + 1) % 7 === weekday &&
      last.opens === day.opens &&
      last.closes === day.closes;
    if (continues) last.to = weekday;
    else ranges.push({ from: weekday, to: weekday, opens: day.opens, closes: day.closes });
  }
  return { ranges, closedDays: closedDays.toSorted((a, b) => a - b) };
}
