import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { OffersSkeleton } from "@/features/admin/offers/components/offers-skeleton";
import { OffersView } from "@/features/admin/offers/components/offers-view";
import { parseOfferTab } from "@/features/admin/offers/status";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.offers");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

// Offers are owner/manager only (§11.3a); the nav hides the module from staff.
async function Offers({ searchParams }: Props) {
  const [, params] = await Promise.all([requireStaff("manager"), searchParams]);
  return <OffersView tab={parseOfferTab(params.tab)} canEdit />;
}

export default async function AdminOffersPage({ searchParams }: Props) {
  const t = await getTranslations("admin.offers");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <Link
          href="/admin/offers/new"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 text-button text-on-brand"
        >
          {t("new")}
        </Link>
      </div>
      <Suspense fallback={<OffersSkeleton />}>
        <Offers searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
