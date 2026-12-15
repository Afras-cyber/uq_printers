import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { QueueSkeleton } from "@/features/admin/quotes/components/queue-skeleton";
import { QuotesView } from "@/features/admin/quotes/components/quotes-view";
import { parseQuoteTab } from "@/features/admin/quotes/tabs";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.quotes");
  return { title: t("metaTitle") };
}

async function Quotes({ searchParams }: Props) {
  const [, params] = await Promise.all([requireStaff(), searchParams]);
  return <QuotesView tab={parseQuoteTab(params.tab)} />;
}

export default async function AdminQuotesPage({ searchParams }: Props) {
  const t = await getTranslations("admin.quotes");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense fallback={<QueueSkeleton />}>
        <Quotes searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
