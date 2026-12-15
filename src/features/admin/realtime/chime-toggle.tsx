"use client";

import { Bell, BellOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { useStoredString } from "@/lib/use-stored-string";
import { playChime, unlockChime } from "./chime";
import { CHIME_KEY } from "./events";

/** Per-device switch for the new-order chime (Plan §11.4: off unless staff turn it on). */
export function ChimeToggle() {
  const t = useTranslations("admin.realtime");
  const [value, setValue] = useStoredString(CHIME_KEY);
  const on = value === "on";
  const labelId = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <span id={labelId} className="text-body text-text-primary">
        {t("chime")}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={labelId}
        onClick={() => {
          if (on) {
            setValue(null);
          } else {
            unlockChime();
            setValue("on");
            playChime();
          }
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-3 text-body text-text-primary hover:bg-surface-alt"
      >
        {on ? (
          <Bell aria-hidden="true" className="size-5" />
        ) : (
          <BellOff aria-hidden="true" className="size-5" />
        )}
        {on ? t("on") : t("off")}
      </button>
    </div>
  );
}
