import { formatInTimeZone } from "date-fns-tz";

// Timestamps are stored in UTC; shop hours, closures and display dates use the shop's zone.
export const SHOP_TIME_ZONE = "Asia/Colombo";

export function formatInShopTime(date: Date | string, pattern: string) {
  return formatInTimeZone(date, SHOP_TIME_ZONE, pattern);
}

// Calendar date in Colombo ("2026-12-11"), matching closures.date.
export function shopDateKey(date: Date | string = new Date()) {
  return formatInTimeZone(date, SHOP_TIME_ZONE, "yyyy-MM-dd");
}

// Weekday in Colombo, 0 = Sunday … 6 = Saturday, matching opening_hours.weekday.
export function shopWeekday(date: Date | string = new Date()) {
  return Number(formatInTimeZone(date, SHOP_TIME_ZONE, "i")) % 7;
}
