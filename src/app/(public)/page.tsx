import { Flame } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { CategoryLinks } from "@/features/catalog/components/category-links";
import { FeaturedProducts } from "@/features/catalog/components/featured-products";
import { ServiceTiles } from "@/features/catalog/components/service-tiles";
import { TrendingStrip } from "@/features/gallery/components/trending-strip";
import { DeliveryCard } from "@/features/home/components/delivery-card";
import { Hero } from "@/features/home/components/hero";
import { HomeSection } from "@/features/home/components/home-section";
import { HowItWorks } from "@/features/home/components/how-it-works";
import { VisitUsCard } from "@/features/home/components/visit-us-card";
import { OffersStrip, OffersStripSkeleton } from "@/features/offers/components/offers-strip";
import {
  ShopStatusBanner,
  ShopStatusBannerSkeleton,
} from "@/features/shop-status/components/shop-status-banner";
import { QuickTrackForm } from "@/features/tracking/components/quick-track-form";

// Cached sections (services, trending, shop, visit us) prerender into the static shell;
// the shop status and offers depend on the current time and stream in <Suspense>.
export default function HomePage() {
  const t = useTranslations("home");

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-4 md:gap-12 md:py-8">
      <div className="flex flex-col gap-5">
        <Suspense fallback={<ShopStatusBannerSkeleton />}>
          <ShopStatusBanner />
        </Suspense>
        <Hero />
      </div>

      <HomeSection
        id="services"
        title={t("services.title")}
        link={{ href: "/services", text: t("services.viewAll"), label: t("services.viewAllLabel") }}
      >
        <ServiceTiles />
      </HomeSection>

      <HomeSection
        id="trending"
        title={t("trending.title")}
        icon={<Flame />}
        link={{ href: "/gallery", text: t("trending.seeAll"), label: t("trending.seeAllLabel") }}
      >
        <TrendingStrip />
      </HomeSection>

      <HomeSection
        id="offers"
        title={t("offers.title")}
        link={{ href: "/offers", text: t("offers.seeAll"), label: t("offers.seeAllLabel") }}
      >
        <Suspense fallback={<OffersStripSkeleton />}>
          <OffersStrip />
        </Suspense>
      </HomeSection>

      <HomeSection
        id="shop"
        title={t("shop.title")}
        link={{ href: "/shop", text: t("shop.browseAll"), label: t("shop.browseAllLabel") }}
      >
        <CategoryLinks />
        <FeaturedProducts />
      </HomeSection>

      <div className="grid items-start gap-8 md:grid-cols-2 md:gap-6">
        <HomeSection id="how" title={t("howItWorks.title")}>
          <HowItWorks />
        </HomeSection>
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
