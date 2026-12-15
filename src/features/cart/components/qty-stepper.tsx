"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

type QtyStepperProps = {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  /** Visible label for the group, e.g. the product name in a cart row. */
  label: string;
  className?: string;
};

const stepClass =
  "inline-flex size-11 items-center justify-center rounded-full bg-surface text-text-primary transition-colors hover:bg-surface-alt disabled:opacity-40 [&_svg]:size-5";

export function QtyStepper({ value, min = 1, max, onChange, label, className }: QtyStepperProps) {
  const t = useTranslations("cart");

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex items-center gap-1 rounded-full bg-surface-alt p-1", className)}
    >
      <button
        type="button"
        aria-label={t("decrease")}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={stepClass}
      >
        <Minus aria-hidden="true" />
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-body-lg font-semibold">
        {value}
      </output>
      <button
        type="button"
        aria-label={t("increase")}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={stepClass}
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}
