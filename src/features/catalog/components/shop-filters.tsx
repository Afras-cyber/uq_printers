"use client";

import { Search } from "lucide-react";
import { debounce, useQueryStates } from "nuqs";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { humanizeSlug } from "@/features/gallery/labels";
import { shopParams } from "../shop-params";
import type { PastPaperFacets } from "../types";

type ShopFiltersProps = {
  categories: { slug: string; name: string }[];
  facets: PastPaperFacets;
};

const selectClass =
  "min-h-12 w-full rounded-lg border border-border bg-surface px-3 text-body-lg text-text-primary";

/**
 * Search, category chips and past-paper filters, all in the URL. Changes re-run the server
 * listing (shallow: false); any change goes back to the first page.
 */
export function ShopFilters({ categories, facets }: ShopFiltersProps) {
  const t = useTranslations("shop");
  const [pending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(shopParams, {
    shallow: false,
    scroll: false,
    history: "replace",
    startTransition,
  });

  const update = (values: Partial<Record<keyof typeof shopParams, string | number | null>>) =>
    void setParams({ ...values, page: null } as Parameters<typeof setParams>[0]);

  const pastPapers = params.category === "past-papers";
  const selects = [
    { key: "grade", options: facets.grades.map((v) => ({ value: v, label: humanizeSlug(v) })) },
    { key: "subject", options: facets.subjects.map((v) => ({ value: v, label: humanizeSlug(v) })) },
    { key: "year", options: facets.years.map((v) => ({ value: String(v), label: String(v) })) },
    {
      key: "medium",
      options: facets.media.map((v) => ({
        value: v,
        label: t("filters.mediumValue", { medium: humanizeSlug(v) }),
      })),
    },
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <search>
        <label htmlFor="shop-search" className="sr-only">
          {t("search")}
        </label>
        <Input
          id="shop-search"
          type="search"
          value={params.q}
          onChange={(event) =>
            void setParams(
              { q: event.target.value, page: null },
              { limitUrlUpdates: event.target.value ? debounce(350) : undefined },
            )
          }
          placeholder={t("searchPlaceholder")}
          icon={<Search />}
        />
      </search>

      <div
        role="group"
        aria-label={t("categories")}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
      >
        <Chip selected={!params.category} onClick={() => update({ category: null })}>
          {t("all")}
        </Chip>
        {categories.map((category) => (
          <Chip
            key={category.slug}
            selected={params.category === category.slug}
            onClick={() =>
              update({
                category: category.slug,
                grade: null,
                subject: null,
                year: null,
                medium: null,
              })
            }
          >
            {category.name}
          </Chip>
        ))}
      </div>

      {pastPapers && (
        <fieldset className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <legend className="sr-only">{t("filters.label")}</legend>
          {selects.map(({ key, options }) => (
            <label
              key={key}
              className="flex flex-col gap-1 text-body font-medium text-text-primary"
            >
              {t(`filters.${key}`)}
              <select
                className={selectClass}
                value={params[key] === null ? "" : String(params[key])}
                onChange={(event) =>
                  update({
                    [key]: event.target.value
                      ? key === "year"
                        ? Number(event.target.value)
                        : event.target.value
                      : null,
                  })
                }
              >
                <option value="">{t("filters.any")}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      )}

      <p role="status" className="sr-only">
        {pending ? t("updating") : ""}
      </p>
    </div>
  );
}
