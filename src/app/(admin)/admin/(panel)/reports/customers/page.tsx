import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/features/admin/auth/session";
import { CustomerReportView } from "@/features/admin/reports/components/customer-report";
import { parseReportParams } from "@/features/admin/reports/range";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.reports");
  return { title: t("customersTitle"), robots: { index: false, follow: false } };
}

// Owner and manager (§11.3).
async function Report({ searchParams }: Props) {
  const [, params] = await Promise.all([requireStaff("manager"), searchParams]);
  return <CustomerReportView {...parseReportParams(params)} />;
}

export default async function AdminCustomerReportsPage({ searchParams }: Props) {
  const t = await getTranslations("admin.reports");
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("customersTitle")}</h1>
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        }
      >
        <Report searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
