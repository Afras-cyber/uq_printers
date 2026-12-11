import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type InputProps = ComponentProps<"input"> & {
  /** Decorative leading icon (e.g. a lucide icon). */
  icon?: ReactNode;
};

// 16px text so iOS Safari does not zoom on focus. Error styling follows `aria-invalid`,
// which `Field` sets together with `aria-describedby` pointing at the message.
export function Input({ className, icon, ...props }: InputProps) {
  const input = (
    <input
      className={cn(
        "min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-body-lg text-text-primary transition-colors placeholder:text-text-secondary hover:border-text-secondary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:bg-danger-soft",
        icon && "pl-11",
        className,
      )}
      {...props}
    />
  );

  if (!icon) return input;

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-text-secondary [&_svg]:size-5"
      >
        {icon}
      </span>
      {input}
    </div>
  );
}
