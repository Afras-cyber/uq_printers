"use client";

import { Flame, LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { useQueryState } from "nuqs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { RemovableChip } from "@/components/ui/chip";
import { cn } from "@/lib/cn";
import {
  facetKeys,
  galleryParams,
  gallerySorts,
  sheetFilterCount,
  type GalleryQuery,
  type GallerySort,
} from "../gallery-params";
import { optionLabel } from "../labels";
import type { GalleryFacets } from "../types";
import { FilterSheet } from "./filter-sheet";
import { useGalleryFilters } from "./use-gallery-params";

type GalleryToolbarProps = { query: GalleryQuery; total: number; facets: GalleryFacets };

/** Sort, Filters (with active count), removable pills, design count and grid/list toggle. */
export function GalleryToolbar({ query, total, facets }: GalleryToolbarProps) {
  const t = useTranslations("gallery");
  const { setParams, pending } = useGalleryFilters();
  // Layout is presentation only: no server round trip.
  const [view, setView] = useQueryState(
    "view",
    galleryParams.view.withOptions({ shallow: true, history: "replace", scroll: false }),
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const active = sheetFilterCount(query);
  const pills = facetKeys
    .filter((key) => key !== "occasion")
    .flatMap((key) => query[key].map((value) => ({ key, value })));

  const apply = (next: GalleryQuery) =>
    void setParams({
      ...Object.fromEntries(facetKeys.map((k) => [k, next[k].length > 0 ? next[k] : null])),
      sort: next.sort === "trending" ? null : next.sort,
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:flex md:justify-end">
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-body-lg font-medium md:min-w-56">
          <Flame aria-hidden="true" className="size-5 shrink-0 text-accent" />
          <span className="sr-only">{t("sortLabel")}</span>
          <select
            value={query.sort}
            onChange={(e) =>
              void setParams({
                sort: e.target.value === "trending" ? null : (e.target.value as GallerySort),
              })
            }
            className="min-h-11 w-full min-w-0 bg-transparent"
          >
            {gallerySorts.map((sort) => (
              <option key={sort} value={sort}>
                {t(`sorts.${sort}`)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className={cn(
            "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 text-body-lg font-medium transition-colors md:min-w-40",
            active > 0
              ? "border-brand bg-brand-soft text-accent"
              : "border-border bg-surface text-text-primary hover:bg-surface-alt",
          )}
        >
          <SlidersHorizontal aria-hidden="true" className="size-5" />
          {t("filters")}
          {/* Name = visible text + " active" ("Filters 2 active"), so it contains the label (2.5.3). */}
          {active > 0 && (
            <>
              <span className="flex size-6 items-center justify-center rounded-full bg-accent text-small font-semibold text-on-accent">
                {active}
              </span>
              <span className="sr-only">{t("activeSuffix")}</span>
            </>
          )}
        </button>
      </div>

      {pills.length > 0 && (
        <div role="group" aria-label={t("applied")} className="flex flex-wrap items-center gap-2">
          {pills.map(({ key, value }) => {
            const label = optionLabel(t, value);
            return (
              <RemovableChip
                key={`${key}:${value}`}
                removeLabel={t("remove", { label })}
                onRemove={() => {
                  const rest = query[key].filter((v) => v !== value);
                  void setParams({ [key]: rest.length > 0 ? rest : null });
                }}
              >
                {label}
              </RemovableChip>
            );
          })}
          <button
            type="button"
            onClick={() =>
              apply({ ...query, size: [], paper: [], finish: [], colour: [], language: [] })
            }
            className="min-h-11 rounded-lg px-2 text-body-lg font-medium text-brand hover:text-accent"
          >
            {t("clearAll")}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p role="status" className="text-body text-text-secondary">
          {t("count", { count: total })}
        </p>
        <div
          role="group"
          aria-label={t("view.label")}
          className="flex gap-1 rounded-xl bg-surface-alt p-1"
        >
          {(["grid", "list"] as const).map((mode) => {
            const Icon = mode === "grid" ? LayoutGrid : List;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                aria-label={t(`view.${mode}`)}
                onClick={() => void setView(mode === "grid" ? null : mode)}
                className={cn(
                  "inline-flex size-11 items-center justify-center rounded-lg transition-colors",
                  view === mode
                    ? "bg-surface text-text-primary"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
              </button>
            );
          })}
        </div>
      </div>

      <FilterSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        facets={facets}
        current={query}
        onApply={apply}
      />
      {pending && (
        <span className="sr-only" role="status">
          {t("loadingMore")}
        </span>
      )}
    </div>
  );
}
