import {
  Award,
  CircleCheck,
  CircleX,
  Clock,
  Copy,
  FileText,
  Flame,
  Layers,
  Mail,
  Plus,
  Smartphone,
} from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CartButton } from "@/components/shared/cart-button";
import { GalleryCard } from "@/components/shared/gallery-card";
import { OfferBar } from "@/components/shared/offer-bar";
import { OfferCard } from "@/components/shared/offer-card";
import { ProductCard } from "@/components/shared/product-card";
import { ServiceTile } from "@/components/shared/service-tile";
import { ShopStatus } from "@/components/shared/shop-status";
import { ShopStatusPill } from "@/components/shared/shop-status-pill";
import { TopBar } from "@/components/shared/top-bar";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ShowcaseInteractive } from "./showcase-interactive";
import { UploadDemo } from "./upload-demo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dev.ui");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

// Fixed far-future end so the showcase never reads the clock on the server.
const SAMPLE_ENDS_AT = "2030-12-15T18:30:00.000Z";

const sampleServices = [
  { key: "invitations", icon: <Mail /> },
  { key: "certificates", icon: <Award /> },
  { key: "photocopy", icon: <Copy /> },
  { key: "laminating", icon: <Layers /> },
  { key: "reload", icon: <Smartphone /> },
  { key: "posters", icon: <FileText /> },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-overline uppercase text-text-secondary">{title}</h2>
      {children}
    </section>
  );
}

// Component showcase for visual checks against docs/figma/Components.png (light + dark).
export default function UiShowcasePage() {
  const t = useTranslations("dev.ui");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1">{t("title")}</h1>
        <p className="text-body text-text-secondary">{t("subtitle")}</p>
      </header>

      <Section title={t("sections.buttons")}>
        <div className="flex flex-wrap gap-3">
          <Button>{t("buttons.primary")}</Button>
          <Button variant="secondary">{t("buttons.secondary")}</Button>
          <WhatsAppButton />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm">
            <Plus aria-hidden="true" />
            {t("buttons.add")}
          </Button>
          <Button variant="ghost" size="sm">
            {t("buttons.ghost")}
          </Button>
          <Button variant="danger" size="sm">
            {t("buttons.danger")}
          </Button>
          <Button size="sm" disabled>
            {t("buttons.disabled")}
          </Button>
        </div>
      </Section>

      <Section title={t("sections.badges")}>
        <div className="flex flex-wrap gap-2">
          <Badge variant="success" icon={<CircleCheck />}>
            {t("badges.open")}
          </Badge>
          <Badge variant="danger" icon={<CircleX />}>
            {t("badges.closed")}
          </Badge>
          <Badge variant="brand" icon={<Clock />}>
            {t("badges.inProgress")}
          </Badge>
          <Badge variant="warning" icon={<Clock />}>
            {t("badges.pending")}
          </Badge>
          <Badge variant="offer">{t("badges.offer")}</Badge>
          <Badge variant="solid">{t("badges.discount")}</Badge>
          <Badge variant="solid" icon={<Flame />}>
            {t("badges.trending")}
          </Badge>
          <Badge>{t("badges.neutral")}</Badge>
        </div>
      </Section>

      <ShowcaseInteractive />
      <UploadDemo />

      <Section title={t("sections.shell")}>
        <div className="flex flex-col overflow-hidden rounded-2xl border border-border">
          <OfferBar
            offerId="showcase"
            badge={t("samples.offerBadge")}
            title={t("samples.offerTitle")}
            endsAt={SAMPLE_ENDS_AT}
          />
          <TopBar status={<ShopStatusPill isOpen />} cart={<CartButton count={2} />} />
        </div>
        <div className="flex gap-2">
          <ShopStatusPill isOpen />
          <ShopStatusPill isOpen={false} />
        </div>
      </Section>

      <Section title={t("sections.status")}>
        <ShopStatus isOpen title={t("samples.openTitle")} message={t("samples.openMessage")} />
        <ShopStatus
          isOpen={false}
          title={t("samples.closedTitle")}
          message={t("samples.closedMessage")}
        />
      </Section>

      <Section title={t("sections.services")}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {sampleServices.map(({ key, icon }) => (
            <ServiceTile
              key={key}
              href={`/services/${key}`}
              icon={icon}
              title={t(`samples.services.${key}.title`)}
              subtitle={t(`samples.services.${key}.subtitle`)}
            />
          ))}
        </div>
      </Section>

      <Section title={t("sections.offers")}>
        <div className="grid gap-3 md:grid-cols-2">
          <OfferCard
            href="/offers"
            badge={t("samples.offerBadge")}
            title={t("samples.offerTitle")}
            description={t("samples.offerDescription")}
            endsAt={SAMPLE_ENDS_AT}
          />
          <OfferCard
            href="/offers"
            badge={t("samples.freeBadge")}
            title={t("samples.freeTitle")}
            description={t("samples.freeDescription")}
            endsAt={SAMPLE_ENDS_AT}
          />
        </div>
      </Section>

      <Section title={t("sections.products")}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <ProductCard
            href="/shop/a4-exercise-book-80"
            name={t("samples.products.exercise")}
            priceCents={18000}
            compareAtCents={22500}
            discountBadge={t("samples.offerBadge")}
            stock={{ state: "in" }}
            action={
              <Button size="sm" block>
                <Plus aria-hidden="true" />
                {t("buttons.add")}
              </Button>
            }
          />
          <ProductCard
            href="/shop/grade-10-past-papers"
            name={t("samples.products.pastPaper")}
            priceCents={65000}
            stock={{ state: "out" }}
          />
          <ProductCard
            href="/shop/blue-pens-10"
            name={t("samples.products.pens")}
            priceCents={45050}
            stock={{ state: "low", qty: 3 }}
            action={
              <Button size="sm" block>
                <Plus aria-hidden="true" />
                {t("buttons.add")}
              </Button>
            }
          />
        </div>
      </Section>

      <Section title={t("sections.gallery")}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <GalleryCard
            href="/gallery/floral-gold-foil"
            title={t("samples.designs.floral")}
            category={t("samples.designs.wedding")}
            specs={t("samples.designs.floralSpecs").split(",")}
            trending
          />
          <GalleryCard
            href="/gallery/minimal-ivory"
            title={t("samples.designs.ivory")}
            category={t("samples.designs.wedding")}
            specs={t("samples.designs.ivorySpecs").split(",")}
          />
        </div>
      </Section>

      <Section title={t("sections.skeleton")}>
        <Card className="flex w-44 flex-col gap-3 p-4" aria-busy="true">
          <Skeleton className="size-12 rounded-xl" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </Card>
      </Section>
    </main>
  );
}
