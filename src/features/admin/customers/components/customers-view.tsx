import { Users } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import type { Staff } from "@/features/admin/auth/session";
import {
  canSeeSpend,
  customerFiltersToSearch,
  EMPTY_CUSTOMER_FILTERS,
  PAGE_SIZE,
  type CustomerFilters,
} from "../filters";
import { listCustomers } from "../queries";
import { CustomerFiltersBar } from "./customer-filters";
import { CustomersList } from "./customers-list";
import { ExportButton } from "./export-button";

/** /admin/customers: filters from the URL, then cards (phones) or the table (768 px and up). */
export async function CustomersView({
  filters,
  staff,
}: {
  filters: CustomerFilters;
  staff: Staff;
}) {
  const now = new Date();
  const [{ rows, total }, t] = await Promise.all([
    listCustomers(filters, staff.role, now),
    getTranslations("admin.customers"),
  ]);
  const withSpend = canSeeSpend(staff.role);
  const unfiltered =
    customerFiltersToSearch({ ...filters, limit: PAGE_SIZE, sort: "last" }) ===
    customerFiltersToSearch(EMPTY_CUSTOMER_FILTERS);

  return (
    <div className="flex flex-col gap-4">
      <CustomerFiltersBar
        key={customerFiltersToSearch(filters)}
        filters={filters}
        role={staff.role}
      />
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-center">
          <Users aria-hidden="true" className="size-8 text-text-secondary" />
          <h2 className="text-h3 text-text-primary">
            {unfiltered ? t("emptyAll.title") : t("empty.title")}
          </h2>
          <p className="text-body text-text-secondary">
            {unfiltered ? t("emptyAll.description") : t("empty.description")}
          </p>
          {!unfiltered && (
            <Link
              href="/admin/customers"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("empty.clear")}
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-body text-text-secondary" aria-live="polite">
              {t("count", { shown: rows.length, total })}
            </p>
            {withSpend && <ExportButton filters={filters} />}
          </div>
          <CustomersList rows={rows} withSpend={withSpend} nowIso={now.toISOString()} />
          {rows.length < total && (
            <Link
              href={`/admin/customers${customerFiltersToSearch({ ...filters, limit: filters.limit + PAGE_SIZE })}`}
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
