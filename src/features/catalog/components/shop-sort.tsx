"use client";

import { ArrowDownUp } from "lucide-react";
import { useQueryStates } from "nuqs";
import { useTranslations } from "next-intl";
import { shopParams, shopSorts, type ShopSort } from "../shop-params";

export function ShopSortSelect() {
  const t = useTranslations("shop.sort");
  const [{ sort }, setParams] = useQueryStates(
    { sort: shopParams.sort, page: shopParams.page },
    { shallow: false, scroll: false, history: "replace" },
  );

  return (
    <label className="flex items-center gap-2 text-body font-medium text-text-primary">
      <ArrowDownUp aria-hidden="true" className="size-5" />
      <span className="sr-only">{t("label")}</span>
      <select
        value={sort}
        onChange={(event) => void setParams({ sort: event.target.value as ShopSort, page: null })}
        className="min-h-11 rounded-lg bg-transparent pr-1 text-body-lg font-medium"
      >
        {shopSorts.map((value) => (
          <option key={value} value={value}>
            {t(value)}
          </option>
        ))}
      </select>
    </label>
  );
}
