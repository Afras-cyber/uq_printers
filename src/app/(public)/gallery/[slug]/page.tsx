import { ChevronLeft, Flame, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { GalleryCard } from "@/components/shared/gallery-card";
import { JsonLd } from "@/components/shared/json-ld";
import { PageSection } from "@/components/shared/page-section";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { ShareButton } from "@/features/catalog/components/share-button";
import { getService } from "@/features/catalog/queries";
import { DesignViewBeacon } from "@/features/gallery/components/design-view-beacon";
import { designJsonLd } from "@/features/gallery/json-ld";
import { optionLabel } from "@/features/gallery/labels";
import { getDesign, getDesignIndex, getSimilarDesigns } from "@/features/gallery/queries";
import { formatLKR } from "@/lib/money";
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

// Published designs prerender at build; new ones render on their first request.
export async function generateStaticParams() {
  return (await getDesignIndex()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getDesign((await params).slug);
  if (!result || !("design" in result)) return {};
  const { design } = result;
  const base = pageMetadata({
    title: design.title,
    description: design.description ?? design.title,
    path: `/gallery/${design.slug}`,
  });
  return design.image
    ? { ...base, openGraph: { ...base.openGraph, images: [{ url: design.image.src }] } }
    : base;
}

export default async function DesignPage({ params }: Props) {
  const { slug } = await params;
  const result = await getDesign(slug);
  if (!result) notFound();
  if ("redirectTo" in result) permanentRedirect(`/gallery/${result.redirectTo}`);
  const { design } = result;

  const [service, similar, t, tGallery, tServices] = await Promise.all([
    getService(design.serviceSlug),
    getSimilarDesigns(design),
    getTranslations("gallery.detail"),
    getTranslations("gallery"),
    getTranslations("services"),
  ]);
  const label = (value: string) => optionLabel(tGallery, value);
  const occasion = design.occasions[0];

  // Pre-select the matching options on the service page (S4.1 pickers read these params).
  const quote = new URLSearchParams({ design: design.slug });
  if (occasion) quote.set("occasion", occasion);
  if (design.sizes[0]) quote.set("size", design.sizes[0]);
  if (design.papers[0]) quote.set("paper", design.papers[0]);
  if (design.finishes[0]) quote.set("finish", design.finishes[0]);

  const unit =
    service?.priceUnit && tServices.has(`units.${service.priceUnit}`)
      ? tServices(`units.${service.priceUnit}`)
      : null;
  const specs: [string, string][] = [
    [t("spec.service"), service?.name ?? label(design.serviceSlug)],
    ...(occasion ? [[t("spec.occasion"), label(occasion)] as [string, string]] : []),
    ...(design.sizes.length
      ? [[t("spec.size"), design.sizes.map(label).join(", ")] as [string, string]]
      : []),
    ...(design.papers.length
      ? [[t("spec.paper"), design.papers.map(label).join(", ")] as [string, string]]
      : []),
    ...(design.finishes.length
      ? [[t("spec.finish"), design.finishes.map(label).join(", ")] as [string, string]]
      : []),
    ...(design.languages.length
      ? [[t("spec.language"), design.languages.map(label).join(" + ")] as [string, string]]
      : []),
    ...(design.colours.length
      ? [[t("spec.colour"), design.colours.map(label).join(", ")] as [string, string]]
      : []),
  ];

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-4 md:py-8">
      <DesignViewBeacon designId={design.id} />
      <JsonLd data={designJsonLd(design, { occasion: occasion ? label(occasion) : undefined })} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: tGallery("title"), path: "/gallery" },
          ...(occasion ? [{ name: label(occasion), path: `/gallery?occasion=${occasion}` }] : []),
          { name: design.title, path: `/gallery/${design.slug}` },
        ])}
      />
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/gallery"
          aria-label={t("back")}
          className={buttonVariants({ variant: "secondary", size: "icon" })}
        >
          <ChevronLeft aria-hidden="true" />
        </Link>
        <p aria-hidden="true" className="text-h3 text-text-primary">
          {t("heading")}
        </p>
        <ShareButton title={design.title} label={t("share")} />
      </div>

      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <ProductGallery
          images={design.images}
          placeholder={<Mail aria-hidden="true" className="size-16" />}
          badge={
            design.pinned ? (
              <Badge variant="solid" icon={<Flame />}>
                {t("trendingBadge")}
              </Badge>
            ) : null
          }
        />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            {occasion && <p className="text-overline uppercase text-brand">{label(occasion)}</p>}
            <h1 className="text-h1 text-text-primary">{design.title}</h1>
            {design.description && (
              <p className="text-body-lg text-text-secondary">{design.description}</p>
            )}
            {service?.fromCents != null && unit && (
              <>
                <p className="text-price text-text-primary">
                  {t("fromPrice", { price: formatLKR(service.fromCents, { cents: "auto" }), unit })}
                </p>
                <p className="text-body text-text-secondary">{t("priceNote")}</p>
              </>
            )}
          </div>

          <Card className="px-4">
            <dl className="divide-y divide-border">
              {specs.map(([term, value]) => (
                <div key={term} className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="text-body-lg text-text-secondary">{term}</dt>
                  <dd className="text-right text-body-lg text-text-primary">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <div className="flex flex-col gap-3">
            <Link
              href={`/services/${design.serviceSlug}?${quote}`}
              className={buttonVariants({ block: true })}
            >
              {t("quote")}
            </Link>
            <WhatsAppButton
              message={t("askMessage", {
                title: design.title,
                url: absoluteUrl(`/gallery/${design.slug}`),
              })}
              block
            >
              {t("ask")}
            </WhatsAppButton>
            <p className="text-center text-body text-text-secondary">{t("note")}</p>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <PageSection
          id="similar"
          title={t("similar")}
          link={{
            href: occasion ? `/gallery?occasion=${occasion}` : "/gallery",
            text: tGallery("seeAll"),
            label: t("seeAllLabel"),
          }}
        >
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {similar.map((item) => (
              <li key={item.id} className="flex">
                <GalleryCard
                  href={`/gallery/${item.slug}`}
                  title={item.title}
                  category={label(item.occasions[0] ?? item.serviceSlug)}
                  specs={[item.sizes[0], item.papers[0], item.finishes[0]]
                    .filter((value): value is string => !!value)
                    .map(label)}
                  image={item.image ?? undefined}
                  trending={item.pinned}
                  className="w-full"
                />
              </li>
            ))}
          </ul>
        </PageSection>
      )}
    </main>
  );
}
