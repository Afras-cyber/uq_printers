import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditView } from "@/features/admin/audit/components/audit-view";
import { parseAuditFilters } from "@/features/admin/audit/filters";
import { requireStaff } from "@/features/admin/auth/session";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.audit");
  return { title: t("title"), robots: { index: false, follow: false } };
}

// Owner and manager (§11.3).
async function Audit({ searchParams }: Props) {
  const [, params] = await Promise.all([requireStaff("manager"), searchParams]);
  return <AuditView filters={parseAuditFilters(params)} />;
}

export default async function AdminAuditPage({ searchParams }: Props) {
  const t = await getTranslations("admin.audit");
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-3">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        }
      >
        <Audit searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
