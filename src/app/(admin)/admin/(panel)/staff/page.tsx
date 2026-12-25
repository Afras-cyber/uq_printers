import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/features/admin/auth/session";
import { StaffManager } from "@/features/admin/staff/components/staff-manager";
import { listStaff } from "@/features/admin/staff/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.staff");
  return { title: t("title"), robots: { index: false, follow: false } };
}

// Owner only (§11.3): the check comes before the service-role read in listStaff().
async function StaffList() {
  const owner = await requireStaff("owner");
  return <StaffManager staff={await listStaff()} ownId={owner.id} />;
}

export default async function AdminStaffPage() {
  const t = await getTranslations("admin.staff");
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-3">
            <Skeleton className="h-12 w-44" />
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        }
      >
        <StaffList />
      </Suspense>
    </main>
  );
}
