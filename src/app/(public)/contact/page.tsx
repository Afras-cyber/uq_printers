import { Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MapEmbed } from "@/features/content/components/map-embed";
import { VisitUsCard } from "@/features/home/components/visit-us-card";
import { localBusinessJsonLd } from "@/features/shop-status/json-ld";
import { getShopInfo } from "@/features/shop-status/queries";
import { formatPhone } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("content.contact");
  return pageMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: "/contact",
  });
}

export default async function ContactPage() {
  const [info, t] = await Promise.all([getShopInfo(), getTranslations("content.contact")]);
  const place = info.address ?? `${info.name}, Avissawella, Sri Lanka`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 md:py-10">
      <JsonLd data={localBusinessJsonLd(info)} />
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("intro")}</p>
      </header>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <section aria-labelledby="visit-shop" className="flex flex-col gap-3">
          <h2 id="visit-shop" className="text-h2 text-text-primary">
            {t("visit")}
          </h2>
          <MapEmbed query={place} />
          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "secondary", block: true })}
          >
            <MapPin aria-hidden="true" />
            {t("directions")}
          </a>
        </section>

        <div className="flex flex-col gap-4">
          <VisitUsCard />
          <Card className="flex flex-col gap-3 p-4">
            {info.phone && (
              <a
                href={`tel:${info.phone}`}
                className={buttonVariants({ variant: "secondary", block: true })}
              >
                <Phone aria-hidden="true" />
                {t("call")} · {formatPhone(info.phone)}
              </a>
            )}
            {info.email && (
              <a
                href={`mailto:${info.email}`}
                className={buttonVariants({ variant: "secondary", block: true })}
              >
                <Mail aria-hidden="true" />
                {info.email}
              </a>
            )}
            <WhatsAppButton message={t("whatsappMessage")} block>
              {t("whatsapp")}
            </WhatsAppButton>
            <p className="text-small text-text-secondary">{t("whatsappNote")}</p>
          </Card>
          <p className="text-body text-text-secondary">{t("privacyRequest")}</p>
        </div>
      </div>
    </main>
  );
}
