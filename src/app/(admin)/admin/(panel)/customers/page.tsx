import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { parseCustomerFilters } from "@/features/admin/customers/filters";
import { CustomersListSkeleton } from "@/features/admin/customers/components/customers-skeleton";
import { CustomersView } from "@/features/admin/customers/components/customers-view";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.customers");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

// Every staff role opens the list; spend, sorting by spend and export are owner/manager (§11.3a).
async function Customers({ searchParams }: Props) {
  const [staff, params] = await Promise.all([requireStaff(), searchParams]);
  return <CustomersView filters={parseCustomerFilters(params, staff.role)} staff={staff} />;
}

export default async function AdminCustomersPage({ searchParams }: Props) {
  const t = await getTranslations("admin.customers");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense fallback={<CustomersListSkeleton />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
