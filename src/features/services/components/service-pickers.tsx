import { Suspense } from "react";
import type { PickerGroup } from "../types";
import { OptionGroups } from "./option-groups";
import { OptionPickers } from "./option-pickers";

/**
 * Pickers read search params, so they render on the client inside <Suspense>; the fallback is
 * the same markup with the default choices, so the prerendered page has no layout shift.
 */
export function ServicePickers({
  groups,
  className,
}: {
  groups: PickerGroup[];
  className?: string;
}) {
  const visible = groups.filter((group) => group.options.length > 0);
  if (visible.length === 0) return null;
  return (
    <Suspense fallback={<OptionGroups groups={visible} className={className} />}>
      <OptionPickers groups={visible} className={className} />
    </Suspense>
  );
}
