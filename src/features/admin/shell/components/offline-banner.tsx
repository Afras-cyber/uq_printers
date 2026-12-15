"use client";

import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Plan §11.1 rule 5: no offline writes, so say clearly when the connection is gone. */
export function OfflineBanner() {
  const t = useTranslations("admin.shell");
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

  return (
    <div role="status" aria-live="polite">
      {!online && (
        <p className="flex items-center gap-2 bg-warning-soft px-4 py-2 text-body text-warning">
          <WifiOff aria-hidden="true" className="size-5 shrink-0" />
          {t("offline")}
        </p>
      )}
    </div>
  );
}
