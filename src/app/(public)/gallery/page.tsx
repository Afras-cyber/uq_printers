import { Flame } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageSection } from "@/components/shared/page-section";
import { SectionSwitcher } from "@/components/shared/section-switcher";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GalleryBrowser } from "@/features/gallery/components/gallery-browser";
import { TrendingStrip } from "@/features/gallery/components/trending-strip";
import { loadGalleryParams, toGalleryQuery } from "@/features/gallery/gallery-params";
import { getGalleryFacets, getGalleryPage } from "@/features/gallery/queries";
import { pageMetadata } from "@/lib/seo";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Plan §13: filtered URLs are canonical to /gallery, except a single occasion
 * (/gallery?occasion=wedding), which is an occasion landing page worth indexing.
 */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [t, params] = await Promise.all([getTranslations("gallery"), searchParams]);
  const occasion = typeof params.occasion === "string" ? params.occasion : "";
  const single = Object.keys(params).length === 1 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(occasion);
  return pageMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: single ? `/gallery?occasion=${occasion}` : "/gallery",
  });
}

async function Browser({ searchParams }: Props) {
  const query = toGalleryQuery(loadGalleryParams(await searchParams));
  const [initial, facets, t] = await Promise.all([
    getGalleryPage(query, null),
    getGalleryFacets(),
    getTranslations("gallery"),
  ]);
  return (
    <GalleryBrowser
      query={query}
      initial={initial}
      facets={facets}
      trending={
        <PageSection
          id="trending"
          title={t("trendingTitle")}
          icon={<Flame />}
          link={{ href: "#gallery-results", text: t("seeAll"), label: t("seeAllTrendingLabel") }}
        >
          <TrendingStrip />
        </PageSection>
      }
    />
  );
}

function BrowserSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="flex gap-2">
        {["w-14", "w-28", "w-28", "w-32"].map((w, i) => (
          <Skeleton key={i} className={`h-11 rounded-full ${w}`} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/6] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

// The listing depends on URL filters, so it streams; "Load more" continues on the client.
export default async function GalleryPage({ searchParams }: Props) {
  const t = await getTranslations("gallery");
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-4 md:py-8">
      <SectionSwitcher className="md:max-w-md" />
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("intro")}</p>
      </header>
      <Suspense fallback={<BrowserSkeleton />}>
        <Browser searchParams={searchParams} />
      </Suspense>
      <section
        aria-labelledby="gallery-cta"
        className="flex flex-col gap-4 rounded-3xl bg-offer-bg p-5 text-offer-text md:max-w-2xl"
      >
        <h2 id="gallery-cta" className="text-h3">
          {t("cta.title")}
        </h2>
        <p className="text-body-lg">{t("cta.body")}</p>
        <Link href="/services/other-printing" className={buttonVariants({ block: true })}>
          {t("cta.quote")}
        </Link>
        <WhatsAppButton message={t("cta.whatsappMessage")} block>
          {t("cta.whatsapp")}
        </WhatsAppButton>
      </section>
    </main>
  );
}
