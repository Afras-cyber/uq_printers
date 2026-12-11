export type CountdownParts = { days: number; hours: string; minutes: string };

/** Splits the time left until `endsAt` into "2d 01h 00m" parts; `null` once it has passed. */
export function countdownParts(endsAt: Date | string, now: number): CountdownParts | null {
  const msLeft = new Date(endsAt).getTime() - now;
  if (!Number.isFinite(msLeft) || msLeft <= 0) return null;

  // Round up so "0m" only shows when the offer has actually ended.
  const totalMinutes = Math.ceil(msLeft / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  return {
    days,
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
  };
}
