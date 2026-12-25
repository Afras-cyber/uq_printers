"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import type { StaffRole } from "@/features/admin/auth/rules";
import {
  customerFiltersToSearch,
  PAGE_SIZE,
  SEGMENTS,
  sortsFor,
  type CustomerFilters,
} from "../filters";

/** Search, segment chips and sort. Everything lives in the URL (§11.6). */
export function CustomerFiltersBar({
  filters,
  role,
}: {
  filters: CustomerFilters;
  role: StaffRole;
}) {
  const t = useTranslations("admin.customers");
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState(filters.q);

  const go = (next: Partial<CustomerFilters>) =>
    router.push(
      `/admin/customers${customerFiltersToSearch({ ...filters, limit: PAGE_SIZE, ...next })}`,
      { scroll: false },
    );

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        aria-label={t("searchLandmark")}
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          go({ q: q.trim() });
        }}
      >
        <label htmlFor={`${id}-q`} className="sr-only">
          {t("search")}
        </label>
        <Input
          id={`${id}-q`}
          type="search"
          value={q}
          maxLength={80}
          placeholder={t("searchPlaceholder")}
          icon={<Search />}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          {t("searchButton")}
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t("segmentsLabel")}
          className="flex max-w-full gap-2 overflow-x-auto pb-1"
        >
          {SEGMENTS.map((segment) => (
            <Chip
              key={segment}
              selected={filters.segment === segment}
              onClick={() => go({ segment })}
            >
              {t(`segments.${segment}`)}
            </Chip>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-sort`} className="text-body text-text-secondary">
            {t("sortLabel")}
          </label>
          <select
            id={`${id}-sort`}
            value={filters.sort}
            onChange={(e) => go({ sort: e.target.value as CustomerFilters["sort"] })}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-body-lg text-text-primary"
          >
            {sortsFor(role).map((sort) => (
              <option key={sort} value={sort}>
                {t(`sorts.${sort}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
