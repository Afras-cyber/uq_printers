import { Inbox } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import type { Staff } from "@/features/admin/auth/session";
import {
  EMPTY_FILTERS,
  filtersToSearch,
  PAGE_SIZE,
  sameFilters,
  type OrderFilters,
} from "../filters";
import { listOrders } from "../queries";
import { OrderFiltersBar } from "./order-filters";
import { OrdersList } from "./orders-list";

/** /admin/orders: filters from the URL, then cards (phones) or the table (768 px and up). */
export async function OrdersView({ filters, staff }: { filters: OrderFilters; staff: Staff }) {
  const [{ rows, total, transitions }, t] = await Promise.all([
    listOrders(filters),
    getTranslations("admin.orders"),
  ]);
  const unfiltered = sameFilters(filters, EMPTY_FILTERS);

  return (
    <div className="flex flex-col gap-4">
      <OrderFiltersBar key={filtersToSearch(filters)} filters={filters} />
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-center">
          <Inbox aria-hidden="true" className="size-8 text-text-secondary" />
          <h2 className="text-h3 text-text-primary">
            {unfiltered ? t("emptyAll.title") : t("empty.title")}
          </h2>
          <p className="text-body text-text-secondary">
            {unfiltered ? t("emptyAll.description") : t("empty.description")}
          </p>
          {!unfiltered && (
            <Link
              href="/admin/orders"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("empty.clear")}
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="text-body text-text-secondary" aria-live="polite">
            {t("count", { shown: rows.length, total })}
          </p>
          <p className="text-small text-text-secondary md:hidden">{t("swipeHint")}</p>
          <OrdersList rows={rows} transitions={transitions} role={staff.role} />
          {rows.length < total && (
            <Link
              href={`/admin/orders${filtersToSearch({ ...filters, limit: filters.limit + PAGE_SIZE })}`}
              scroll={false}
              className={buttonVariants({ variant: "secondary", className: "self-center" })}
            >
              {t("showMore")}
            </Link>
          )}
        </>
      )}
    </div>
  );
}
