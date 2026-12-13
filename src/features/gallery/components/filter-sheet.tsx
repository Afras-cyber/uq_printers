"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { facetKeys, gallerySorts, type FacetKey, type GalleryQuery } from "../gallery-params";
import { optionLabel } from "../labels";
import type { GalleryFacets } from "../types";
import { ColourSwatch } from "./colour-swatch";
import { serializeQuery } from "./use-gallery-params";

type FilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  facets: GalleryFacets;
  current: GalleryQuery;
  onApply: (next: GalleryQuery) => void;
};

const empty = (query: GalleryQuery): GalleryQuery => ({
  ...query,
  occasion: [],
  size: [],
  paper: [],
  finish: [],
  colour: [],
  language: [],
  sort: "trending",
});

/**
 * Filters sheet (Figma "Gallery – Filters sheet"): choices are a draft until "Show N designs",
 * which shows the live count for the draft so nobody applies a filter that finds nothing.
 */
export function FilterSheet({ open, onOpenChange, facets, current, onApply }: FilterSheetProps) {
  const t = useTranslations("gallery");
  const [draft, setDraft] = useState(current);
  const [wasOpen, setWasOpen] = useState(open);
  // Start each opening from the applied filters.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(current);
  }

  const search = serializeQuery(draft);
  const count = useQuery({
    queryKey: ["gallery-count", search],
    queryFn: async ({ signal }): Promise<number> => {
      const res = await fetch(`/api/gallery${search || "?"}${search ? "&" : ""}count=1`, {
        signal,
      });
      if (!res.ok) throw new Error(`gallery count ${res.status}`);
      return ((await res.json()) as { total: number }).total;
    },
    enabled: open,
    placeholderData: (previous) => previous,
  });

  const toggle = (key: FacetKey, value: string) =>
    setDraft((d) => ({
      ...d,
      [key]: d[key].includes(value) ? d[key].filter((v) => v !== value) : [...d[key], value],
    }));

  const heading = (key: string) => (
    <legend className="mb-3 text-overline uppercase text-text-secondary">
      {t(`sheet.sections.${key}`)}
    </legend>
  );

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("sheet.title")}
      footer={
        <>
          <Button variant="secondary" onClick={() => setDraft(empty)}>
            {t("sheet.reset")}
          </Button>
          <Button
            block
            onClick={() => {
              onApply(draft);
              onOpenChange(false);
            }}
          >
            {count.data === undefined
              ? t("sheet.counting")
              : t("sheet.show", { count: count.data })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6 px-4 py-4">
        <fieldset>
          {heading("sort")}
          <div className="flex flex-wrap gap-2">
            {gallerySorts.map((sort) => (
              <Chip
                key={sort}
                selected={draft.sort === sort}
                onClick={() => setDraft((d) => ({ ...d, sort }))}
              >
                {t(`sorts.${sort}`)}
              </Chip>
            ))}
          </div>
        </fieldset>

        {facetKeys.map((key) =>
          facets[key].length === 0 ? null : (
            <fieldset key={key}>
              {heading(key)}
              <div className="flex flex-wrap gap-2">
                {facets[key].map((value) => {
                  const selected = draft[key].includes(value);
                  const label = optionLabel(t, value);
                  return key === "colour" ? (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      aria-label={label}
                      title={label}
                      onClick={() => toggle(key, value)}
                      className={cn(
                        "relative inline-flex size-12 items-center justify-center rounded-full border-2 transition-colors",
                        selected ? "border-brand" : "border-transparent hover:border-border",
                      )}
                    >
                      <ColourSwatch colour={value} className="size-9" />
                      {selected && (
                        <Check
                          aria-hidden="true"
                          className="absolute -right-0.5 -bottom-0.5 size-5 rounded-full bg-brand p-0.5 text-on-brand"
                        />
                      )}
                    </button>
                  ) : (
                    <Chip key={value} selected={selected} onClick={() => toggle(key, value)}>
                      {label}
                    </Chip>
                  );
                })}
              </div>
            </fieldset>
          ),
        )}
      </div>
    </Sheet>
  );
}
