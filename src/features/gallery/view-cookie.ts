import { shopDateKey } from "@/lib/dates";

/** First-party cookie listing designs this browser has viewed today (Colombo day). */
export const VIEW_COOKIE = "up_dv";
const MAX_IDS = 40;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** "2026-12-13:<uuid>.<uuid>" → today's ids; a cookie from another day counts as empty. */
export function viewedToday(value: string | undefined, now = new Date()): string[] {
  if (!value) return [];
  const [day, ids = ""] = value.split(":");
  if (day !== shopDateKey(now)) return [];
  return ids.split(".").filter((id) => UUID.test(id));
}

/** Cookie value after viewing `designId` (most recent kept when the list is full). */
export function withView(viewed: string[], designId: string, now = new Date()): string {
  const ids = [...viewed.filter((id) => id !== designId), designId].slice(-MAX_IDS);
  return `${shopDateKey(now)}:${ids.join(".")}`;
}

/** Seconds until the next Colombo midnight (UTC+05:30, no DST), so the cookie ends with the day. */
export function secondsUntilShopMidnight(now = new Date()): number {
  const offsetMs = (5 * 60 + 30) * 60_000;
  const local = now.getTime() + offsetMs;
  const nextMidnight = Math.floor(local / 86_400_000 + 1) * 86_400_000;
  return Math.max(60, Math.ceil((nextMidnight - local) / 1000));
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;

/** Crawlers, link previews and audits never count as views. */
export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT.test(userAgent);
}
