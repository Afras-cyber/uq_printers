"use client";

import {
  columnVisibilityFeature,
  tableFeatures,
  useTable,
  type ColumnVisibilityState,
  type DisplayColumnDef,
  type RowData,
} from "@tanstack/react-table";
import { Columns3 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useStoredString } from "@/lib/use-stored-string";

export const listFeatures = tableFeatures({ columnVisibilityFeature });

/** A table column: `header` is also its name in the column chooser. */
export type ListColumn<T extends RowData> = DisplayColumnDef<typeof listFeatures, T> & {
  id: string;
  header: string;
};

type Props<T extends RowData> = {
  rows: T[];
  getKey: (row: T) => string;
  /** Phone card (below 768 px). */
  renderCard: (row: T) => ReactNode;
  /** Table columns (768 px and up). */
  columns: ListColumn<T>[];
  /** Where a row click goes (the first cell should also hold a real link). */
  rowHref: (row: T) => string;
  caption: string;
  /** localStorage key for the chosen columns. */
  storageKey: string;
  chooserLabel: string;
  chooserTitle: string;
  /** Columns that cannot be hidden. */
  fixedColumns?: string[];
  rowClassName?: (row: T) => string | undefined;
};

/**
 * One list, two layouts (Plan §11.1 rule 1): cards below `md`, a TanStack table from `md` with
 * a column chooser remembered on this device. Wide tables never scroll the page sideways:
 * the table scrolls inside its own box.
 */
export function ResponsiveList<T extends RowData>({
  rows,
  getKey,
  renderCard,
  columns,
  rowHref,
  caption,
  storageKey,
  chooserLabel,
  chooserTitle,
  fixedColumns = [],
  rowClassName,
}: Props<T>) {
  const router = useRouter();
  const [stored, setStored] = useStoredString(storageKey);
  const columnVisibility = useMemo<ColumnVisibilityState>(() => {
    try {
      const parsed: unknown = stored ? JSON.parse(stored) : {};
      return parsed && typeof parsed === "object" ? (parsed as ColumnVisibilityState) : {};
    } catch {
      return {};
    }
  }, [stored]);

  const table = useTable({
    features: listFeatures,
    columns,
    data: rows,
    getRowId: (row) => getKey(row),
    state: { columnVisibility },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater;
      setStored(JSON.stringify(next));
    },
  });

  return (
    <>
      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <li key={getKey(row)}>{renderCard(row)}</li>
        ))}
      </ul>

      <div className="hidden flex-col gap-2 md:flex">
        <details className="relative self-end">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-border bg-surface px-4 text-button text-text-primary hover:bg-surface-alt [&::-webkit-details-marker]:hidden">
            <Columns3 aria-hidden="true" className="size-5" />
            {chooserLabel}
          </summary>
          <fieldset className="absolute right-0 z-20 mt-2 flex w-56 flex-col gap-1 rounded-2xl border border-border bg-surface p-3 shadow-elevated">
            <legend className="sr-only">{chooserTitle}</legend>
            {table.getAllLeafColumns().map((column) => {
              const header = column.columnDef.header;
              const fixed = fixedColumns.includes(column.id);
              return (
                <label
                  key={column.id}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-2 text-body",
                    fixed ? "text-text-secondary" : "cursor-pointer hover:bg-surface-alt",
                  )}
                >
                  <input
                    type="checkbox"
                    className="size-5 accent-brand"
                    checked={column.getIsVisible()}
                    disabled={fixed}
                    onChange={(e) => column.toggleVisibility(e.target.checked)}
                  />
                  {typeof header === "string" ? header : column.id}
                </label>
              );
            })}
          </fieldset>
        </details>

        <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full text-left text-body">
            <caption className="sr-only">{caption}</caption>
            <thead className="bg-surface-alt text-small text-text-secondary">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th
                      key={header.id}
                      scope="col"
                      className="px-4 py-3 font-medium whitespace-nowrap"
                    >
                      {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={(event) => {
                    // Links and buttons inside the row keep their own behaviour.
                    if ((event.target as HTMLElement).closest("a, button")) return;
                    router.push(rowHref(row.original));
                  }}
                  className={cn(
                    "cursor-pointer hover:bg-surface-alt",
                    rowClassName?.(row.original),
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
