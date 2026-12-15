import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type OptionCardProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  icon: ReactNode;
  title: string;
  description: string;
};

/** Radio card from the Checkout frame: icon, title, description, radio on the right. */
export function OptionCard({ icon, title, description, id, disabled, ...radio }: OptionCardProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors",
        "has-checked:border-2 has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
        disabled ? "cursor-not-allowed opacity-60" : "hover:bg-surface-alt",
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-text-primary [&_svg]:size-6"
      >
        {icon}
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-body-lg font-medium text-text-primary">{title}</span>
        <span className="text-body text-text-secondary">{description}</span>
      </span>
      <input
        id={id}
        type="radio"
        disabled={disabled}
        className="size-5 shrink-0 accent-brand"
        {...radio}
      />
    </label>
  );
}
