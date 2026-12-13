import { ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageSection } from "@/components/shared/page-section";
import { SectionSwitcher } from "@/components/shared/section-switcher";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { buttonVariants } from "@/components/ui/button";
import { getServices } from "@/features/catalog/queries";
import { TrendingStrip } from "@/features/gallery/components/trending-strip";
import { ServiceRow } from "@/features/services/components/service-row";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("services.landing");
  return pageMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: "/services",
  });
}

export default async function ServicesPage() {
  const [services, t, tHome] = await Promise.all([
    getServices(),
    getTranslations("services.landing"),
    getTranslations("home.trending"),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-4 md:py-8">
      <SectionSwitcher className="md:max-w-md" />
      <div className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("intro")}</p>
      </div>

      <ul className="grid gap-3 md:grid-cols-2">
        {services.map((service) => (
          <li key={service.slug} className="flex *:flex-1">
            <ServiceRow service={service} />
          </li>
        ))}
      </ul>

      <PageSection
        id="trending"
        title={tHome("title")}
        link={{ href: "/gallery", text: tHome("seeAll"), label: tHome("seeAllLabel") }}
      >
        <TrendingStrip />
      </PageSection>

      <div className="grid gap-4 md:grid-cols-2">
        <section
          aria-labelledby="books-heading"
          className="flex flex-col gap-4 rounded-3xl bg-surface-alt p-5"
        >
          <div className="flex items-start gap-4">
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface text-accent [&_svg]:size-6"
            >
              <ShoppingBag />
            </span>
            <div className="flex flex-col gap-1">
              <h2 id="books-heading" className="text-h3 text-text-primary">
                {t("books.title")}
              </h2>
              <p className="text-body text-text-secondary">{t("books.body")}</p>
            </div>
          </div>
          <Link href="/shop" className={buttonVariants({ variant: "secondary", block: true })}>
            {t("books.cta")}
          </Link>
        </section>

        <section
          aria-labelledby="custom-heading"
          className="flex flex-col gap-4 rounded-3xl bg-offer-bg p-5 text-offer-text"
        >
          <h2 id="custom-heading" className="text-h3">
            {t("custom.title")}
          </h2>
          <p className="text-body-lg">{t("custom.body")}</p>
          <Link href="/services/other-printing" className={buttonVariants({ block: true })}>
            {t("custom.cta")}
          </Link>
          <WhatsAppButton message={t("custom.whatsappMessage")} block>
            {t("custom.whatsapp")}
          </WhatsAppButton>
        </section>
      </div>
    </main>
  );
}
