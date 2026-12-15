import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { SlipsView } from "@/features/admin/payments/components/slips-view";
import { QueueSkeleton } from "@/features/admin/quotes/components/queue-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.payments");
  return { title: t("metaTitle") };
}

async function Slips() {
  await requireStaff();
  return <SlipsView />;
}

export default async function AdminPaymentsPage() {
  const t = await getTranslations("admin.payments");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense fallback={<QueueSkeleton />}>
        <Slips />
      </Suspense>
    </main>
  );
}
