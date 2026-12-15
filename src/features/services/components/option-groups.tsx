import { cn } from "@/lib/cn";
import type { PickerGroup } from "../types";

type OptionGroupsProps = {
  groups: PickerGroup[];
  /** Selected value per group key; the first option when missing. */
  values?: Record<string, string>;
  /** Without it the radios are uncontrolled (static Suspense fallback before hydration). */
  onChange?: (key: string, value: string) => void;
  className?: string;
};

const chipClass =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-border bg-surface px-4 text-body-lg text-text-primary transition-colors hover:bg-surface-alt has-checked:border-brand has-checked:bg-brand has-checked:font-medium has-checked:text-on-brand";
const cardClass =
  "group flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-body-lg font-medium text-text-primary transition-colors hover:bg-surface-alt has-checked:border-2 has-checked:border-brand has-checked:bg-brand-soft";
const focusClass =
  "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand";

/**
 * Single-choice option groups as native radios styled like chips (or cards), so keyboard
 * arrows, labels and the selected state work without extra ARIA.
 */
export function OptionGroups({ groups, values = {}, onChange, className }: OptionGroupsProps) {
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {groups.map((group) => {
        const selected = values[group.key] ?? group.options[0]?.value;
        const card = group.variant === "card";
        return (
          <fieldset key={group.key} className="flex min-w-0 flex-col gap-3">
            <legend
              className={cn(
                "mb-3",
                group.headingLegend
                  ? "text-h2 text-text-primary"
                  : "text-overline uppercase text-text-secondary",
                group.hideLegend && "sr-only",
              )}
            >
              {group.legend}
            </legend>
            <div className={card ? "grid grid-cols-2 gap-3" : "flex flex-wrap gap-2"}>
              {group.options.map((option) => {
                const checked = selected === option.value;
                return (
                  <label
                    key={option.value}
                    className={cn(card ? cardClass : chipClass, focusClass)}
                  >
                    <input
                      type="radio"
                      name={group.key}
                      value={option.value}
                      className="sr-only"
                      {...(onChange
                        ? { checked, onChange: () => onChange(group.key, option.value) }
                        : { defaultChecked: checked })}
                    />
                    {card && (
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-alt text-body-lg font-semibold text-text-primary group-has-checked:bg-brand group-has-checked:text-on-brand"
                      >
                        {option.label.charAt(0)}
                      </span>
                    )}
                    {option.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
