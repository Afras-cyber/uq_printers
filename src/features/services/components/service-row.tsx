import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { ServiceSummary } from "@/features/catalog/types";
import { formatLKR } from "@/lib/money";
import { ServiceIcon } from "./service-icon";

/** Services landing row: icon, name (+ Popular), summary and "from" price; the row is the link. */
export function ServiceRow({ service }: { service: ServiceSummary }) {
  const t = useTranslations("services");
  let from: string | null = null;
  if (service.fromCents !== null) {
    const price = formatLKR(service.fromCents, { cents: "auto" });
    const unit = service.priceUnit;
    from =
      unit && t.has(`units.${unit}`)
        ? t("landing.fromPriceUnit", { price, unit: t(`units.${unit}`) })
        : t("landing.fromPrice", { price });
  }
  const details = [service.summary, from].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/services/${service.slug}`}
      className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 text-text-primary transition-colors hover:border-brand"
    >
      <ServiceIcon slug={service.slug} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-h3">{service.name}</span>
          {service.popular && <Badge variant="brand">{t("landing.popular")}</Badge>}
        </span>
        {details && <span className="text-body text-text-secondary">{details}</span>}
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-secondary" />
    </Link>
  );
}
