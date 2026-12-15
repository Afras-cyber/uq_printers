import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { DashboardSkeleton } from "@/features/admin/dashboard/components/dashboard-skeleton";
import { DashboardView } from "@/features/admin/dashboard/components/dashboard-view";
import { formatInShopTime } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.panel");
  return { title: t("metaTitle") };
}

export default async function AdminDashboardPage() {
  const staff = await requireStaff();
  const [t, tDash] = await Promise.all([
    getTranslations("admin.panel"),
    getTranslations("admin.dashboard"),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 lg:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">
          {tDash("greeting", { name: staff.name })} ·{" "}
          {tDash("today", { date: formatInShopTime(new Date(), "EEEE d MMMM") })}
        </p>
      </div>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardView staff={staff} />
      </Suspense>
    </main>
  );
}
