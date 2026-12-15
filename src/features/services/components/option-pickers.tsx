"use client";

import { parseAsStringLiteral, useQueryStates } from "nuqs";
import { useMemo } from "react";
import type { PickerGroup } from "../types";
import { OptionGroups } from "./option-groups";

/**
 * Interactive option groups kept in the URL (`?size=a5&paper=art-card`), so a choice survives
 * refresh and sharing, and the quote/reload form (S7.3) can read the same params as defaults.
 */
export function OptionPickers({
  groups,
  className,
}: {
  groups: PickerGroup[];
  className?: string;
}) {
  const parsers = useMemo(
    () =>
      Object.fromEntries(
        groups.map((group) => {
          const values = group.options.map((o) => o.value);
          return [group.key, parseAsStringLiteral(values).withDefault(values[0] ?? "")];
        }),
      ),
    [groups],
  );
  const [values, setValues] = useQueryStates(parsers, { history: "replace", scroll: false });

  return (
    <OptionGroups
      groups={groups}
      values={values}
      onChange={(key, value) => void setValues({ [key]: value })}
      className={className}
    />
  );
}
