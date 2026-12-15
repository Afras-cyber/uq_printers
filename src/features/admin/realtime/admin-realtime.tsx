"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { playChime } from "./chime";
import { CHIME_KEY, FALLBACK_POLL_MS, REFRESH_DEBOUNCE_MS, toStaffEvent } from "./events";

type Change = Parameters<typeof toStaffEvent>[0];

/**
 * Staff Realtime (Plan §11.4): new orders and slips show a toast (and a chime if this device
 * turned it on), and every change re-renders the open admin page from the server, so the
 * dashboard counters, lists and queues stay current. If the socket is down the page refreshes
 * every 30 s and a small "reconnecting" note shows.
 */
export function AdminRealtime() {
  const t = useTranslations("admin.realtime");
  const router = useRouter();
  const [state, setState] = useState<"connecting" | "live" | "down">("connecting");
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    const refreshSoon = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => router.refresh(), REFRESH_DEBOUNCE_MS);
    };

    const announce = (change: Change) => {
      const event = toStaffEvent(change);
      if (event.type !== "changed") {
        if (window.localStorage.getItem(CHIME_KEY) === "on") playChime();
        if (event.type === "newOrder") {
          toast.info(t("newOrder", { code: event.code }), {
            action: { label: t("open"), onClick: () => router.push("/admin/orders") },
          });
        } else {
          toast.info(t("newSlip"), {
            action: { label: t("review"), onClick: () => router.push("/admin/payments") },
          });
        }
      }
      refreshSoon();
    };

    const channel = supabase.channel("admin-orders");
    void (async () => {
      // The socket must carry the staff JWT, or RLS hides every row.
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      await supabase.realtime.setAuth(data.session?.access_token ?? null);
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (p) =>
          announce({ table: "orders", eventType: p.eventType, new: p.new, old: p.old }),
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, (p) =>
          announce({ table: "payments", eventType: p.eventType, new: p.new, old: p.old }),
        )
        .subscribe((status) => {
          if (!cancelled) setState(status === "SUBSCRIBED" ? "live" : "down");
        });
    })();

    return () => {
      cancelled = true;
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [router, t]);

  // Fallback polling while the socket is down.
  useEffect(() => {
    if (state !== "down") return;
    const id = setInterval(() => router.refresh(), FALLBACK_POLL_MS);
    return () => clearInterval(id);
  }, [state, router]);

  return (
    <div role="status" aria-live="polite" data-realtime={state} className="print:hidden">
      {state === "down" && (
        <p className="flex items-center gap-2 bg-surface-alt px-4 py-1.5 text-small text-text-secondary">
          <RefreshCw aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
          {t("reconnecting")}
        </p>
      )}
    </div>
  );
}
