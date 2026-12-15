import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { OffersStrip, OffersStripSkeleton } from "@/features/offers/components/offers-strip";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("content.offers");
  return pageMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: "/offers",
  });
}

// Static shell; the offer list depends on the current time, so it streams.
export default async function OffersPage() {
  const t = await getTranslations("content.offers");
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("intro")}</p>
      </header>
      <section aria-labelledby="offers-list" className="flex flex-col gap-3">
        {/* Offer cards use h3 titles; this keeps the outline h1 → h2 → h3. */}
        <h2 id="offers-list" className="sr-only">
          {t("listHeading")}
        </h2>
        <Suspense fallback={<OffersStripSkeleton layout="grid" />}>
          <OffersStrip layout="grid" />
        </Suspense>
      </section>
      <p className="text-body text-text-secondary">{t("couponNote")}</p>
    </main>
  );
}
