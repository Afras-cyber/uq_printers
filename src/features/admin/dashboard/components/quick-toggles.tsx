"use client";

import { Check, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { setQuickToggle } from "../actions";
import type { QuickToggleKey, QuickToggles as QuickToggleState } from "../types";

const KEYS: QuickToggleKey[] = ["emergencyClosed", "freeDelivery", "codFee"];

type QuickTogglesProps = {
  toggles: QuickToggleState;
  /** Formatted COD fee for the hint ("Rs. 100.00"). */
  codFee: string;
  /** Staff see the switches but cannot change them (Plan §11.3). */
  canEdit: boolean;
};

/** One-tap switches (Plan §11.2a). The server re-renders the page with the saved values. */
export function QuickToggles({ toggles, codFee, canEdit }: QuickTogglesProps) {
  const t = useTranslations("admin.dashboard");
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    toggles,
    (state, change: { key: QuickToggleKey; value: boolean }) => ({
      ...state,
      [change.key]: change.value,
    }),
  );

  function change(key: QuickToggleKey, value: boolean) {
    const name = t(`toggle.${key}`);
    startTransition(async () => {
      setOptimistic({ key, value });
      const result = await setQuickToggle({ toggle: key, value });
      if (result.ok) {
        toast.success(t("toggle.saved", { name, state: t(value ? "toggle.on" : "toggle.off") }));
      } else {
        toast.error(t("toggle.failed", { name }));
      }
    });
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {KEYS.map((key) => {
        const on = optimistic[key];
        const hintId = `toggle-${key}-hint`;
        return (
          <li key={key} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span id={`toggle-${key}`} className="text-body font-semibold text-text-primary">
                {t(`toggle.${key}`)}
              </span>
              <span id={hintId} className="text-body text-text-secondary">
                {key === "codFee"
                  ? t("toggle.codFeeHint", { amount: codFee })
                  : t(`toggle.${key}Hint`)}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-labelledby={`toggle-${key}`}
              aria-describedby={hintId}
              disabled={!canEdit || pending}
              onClick={() => change(key, !on)}
              className={cn(
                "inline-flex min-h-11 min-w-20 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 text-button transition-colors disabled:cursor-not-allowed",
                on
                  ? "border-transparent bg-brand text-on-brand"
                  : "border-border bg-surface text-text-primary hover:bg-surface-alt",
                !canEdit && "opacity-70",
              )}
            >
              {on ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <Minus aria-hidden="true" className="size-4" />
              )}
              {t(on ? "toggle.on" : "toggle.off")}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
