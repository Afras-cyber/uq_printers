"use client";

import { useEffect } from "react";

/**
 * Reports one view of this design (Plan §8.8). The server decides whether it counts: once per
 * browser per Colombo day, never for bots, rate-limited per network.
 */
export function DesignViewBeacon({ designId }: { designId: string }) {
  useEffect(() => {
    void fetch("/api/gallery/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ designId }),
      keepalive: true,
    }).catch(() => {
      // Counting views is best effort; the page never depends on it.
    });
  }, [designId]);
  return null;
}
