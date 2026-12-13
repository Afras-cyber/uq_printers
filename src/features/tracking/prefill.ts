import type { TrackOrderValues } from "./schemas";

/**
 * Hands the home quick-track values to /track (S8 reads and clears this key, then calls the
 * track action). sessionStorage keeps the phone number out of URLs, history and server logs.
 */
export const TRACK_PREFILL_KEY = "up_track_prefill";

export function saveTrackPrefill(values: TrackOrderValues) {
  try {
    sessionStorage.setItem(TRACK_PREFILL_KEY, JSON.stringify(values));
  } catch {
    // Storage blocked: /track simply opens with an empty form.
  }
}
