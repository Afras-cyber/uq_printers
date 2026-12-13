import { Flame } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { JsonLd } from "@/components/shared/json-ld";
import { PageSection } from "@/components/shared/page-section";
import { Card } from "@/components/ui/card";
import { CategoryLinks } from "@/features/catalog/components/category-links";
import { FeaturedProducts } from "@/features/catalog/components/featured-products";
import { ServiceTiles } from "@/features/catalog/components/service-tiles";
import { TrendingStrip } from "@/features/gallery/components/trending-strip";
import { DeliveryCard } from "@/features/home/components/delivery-card";
import { Hero } from "@/features/home/components/hero";
import { HowItWorks } from "@/features/home/components/how-it-works";
import { VisitUsCard } from "@/features/home/components/visit-us-card";
import { OffersStrip, OffersStripSkeleton } from "@/features/offers/components/offers-strip";
import {
  ShopStatusBanner,
  ShopStatusBannerSkeleton,
} from "@/features/shop-status/components/shop-status-banner";
import { localBusinessJsonLd } from "@/features/shop-status/json-ld";
import { getShopInfo } from "@/features/shop-status/queries";
import { QuickTrackForm } from "@/features/tracking/components/quick-track-form";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Store JSON-LD from the cached shop info (hours, closures, contact). */
async function BusinessJsonLd() {
  return <JsonLd data={localBusinessJsonLd(await getShopInfo())} />;
}

// Cached sections (services, trending, shop, visit us) prerender into the static shell;
// the shop status and offers depend on the current time and stream in <Suspense>.
export default function HomePage() {
  const t = useTranslations("home");

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-4 md:gap-12 md:py-8">
      <BusinessJsonLd />
      <div className="flex flex-col gap-5">
        <Suspense fallback={<ShopStatusBannerSkeleton />}>
          <ShopStatusBanner />
        </Suspense>
        <Hero />
      </div>

      <PageSection
        id="services"
        title={t("services.title")}
        link={{ href: "/services", text: t("services.viewAll"), label: t("services.viewAllLabel") }}
      >
        <ServiceTiles />
      </PageSection>

      <PageSection
        id="trending"
        title={t("trending.title")}
        icon={<Flame />}
        link={{ href: "/gallery", text: t("trending.seeAll"), label: t("trending.seeAllLabel") }}
      >
        <TrendingStrip />
      </PageSection>

      <PageSection
        id="offers"
        title={t("offers.title")}
        link={{ href: "/offers", text: t("offers.seeAll"), label: t("offers.seeAllLabel") }}
      >
        <Suspense fallback={<OffersStripSkeleton />}>
          <OffersStrip />
        </Suspense>
      </PageSection>

      <PageSection
        id="shop"
        title={t("shop.title")}
        link={{ href: "/shop", text: t("shop.browseAll"), label: t("shop.browseAllLabel") }}
      >
        <CategoryLinks />
        <FeaturedProducts />
      </PageSection>

      <div className="grid items-start gap-8 md:grid-cols-2 md:gap-6">
        <PageSection id="how" title={t("howItWorks.title")}>
          <HowItWorks />
        </PageSection>
        <Card className="p-4">
          <section aria-labelledby="track-heading" className="flex flex-col gap-4">
            <h2 id="track-heading" className="text-h3 text-text-primary">
              {t("track.title")}
            </h2>
            <QuickTrackForm />
          </section>
        </Card>
        <DeliveryCard />
        <VisitUsCard />
      </div>
    </main>
  );
}
