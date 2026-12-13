import { Clock, Package, Truck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

const trust = [
  { key: "cod", icon: Truck },
  { key: "courier", icon: Package },
  { key: "track", icon: Clock },
] as const;

export function Hero() {
  const t = useTranslations("home.hero");

  return (
    <section aria-labelledby="hero-heading" className="flex flex-col gap-4 lg:max-w-3xl">
      <p className="text-overline uppercase text-brand">{t("overline")}</p>
      <h1
        id="hero-heading"
        className="text-h1 text-text-primary md:text-[2.25rem] md:leading-[2.75rem]"
      >
        {t("title")}
      </h1>
      <p className="text-body-lg text-text-secondary">{t("body")}</p>
      <div className="flex flex-col gap-3 md:flex-row">
        <Link
          href="/services/invitations"
          className={buttonVariants({ block: true, className: "md:w-auto" })}
        >
          {t("cta")}
        </Link>
        <WhatsAppButton message={t("whatsappMessage")} block className="md:w-auto">
          {t("whatsapp")}
        </WhatsAppButton>
      </div>
      <ul aria-label={t("trust.label")} className="flex flex-wrap gap-2">
        {trust.map(({ key, icon: Icon }) => (
          <li key={key}>
            <Badge
              variant="neutral"
              icon={<Icon />}
              className="border border-border bg-surface px-3 py-1.5"
            >
              {t(`trust.${key}`)}
            </Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
