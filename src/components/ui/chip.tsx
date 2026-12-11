import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const chipBase =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-body-lg transition-colors [&_svg]:size-4 [&_svg]:shrink-0";

type ChipProps = Omit<ComponentProps<"button">, "aria-pressed"> & {
  selected?: boolean;
};

/** Toggle chip (filters, options). Selection is exposed with `aria-pressed`. */
export function Chip({ className, selected = false, type = "button", ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        chipBase,
        selected
          ? "bg-brand font-medium text-on-brand hover:bg-accent hover:text-on-accent"
          : "border border-border bg-surface text-text-primary hover:bg-surface-alt",
        className,
      )}
      {...props}
    />
  );
}

type RemovableChipProps = {
  children: ReactNode;
  /** Accessible name of the remove button, e.g. "Remove A5". */
  removeLabel: string;
  onRemove: () => void;
  className?: string;
};

/** Applied-filter chip; the whole chip is the remove button. */
export function RemovableChip({ children, removeLabel, onRemove, className }: RemovableChipProps) {
  return (
    <button
      type="button"
      aria-label={removeLabel}
      onClick={onRemove}
      className={cn(
        chipBase,
        "bg-brand-soft pr-3 font-medium text-accent hover:bg-surface-alt",
        className,
      )}
    >
      <span>{children}</span>
      <X aria-hidden="true" />
    </button>
  );
}
