import { Info, Zap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Fragment } from "react";
import { PageSection } from "@/components/shared/page-section";
import { Card } from "@/components/ui/card";
import type { ServiceDetail } from "@/features/catalog/types";
import { humanizeSlug, optionLabel } from "@/features/gallery/labels";
import { ClosedDaysNote } from "@/features/shop-status/components/closed-days-note";
import { formatLKR } from "@/lib/money";
import type { PickerGroup } from "../types";
import { InfoBanner } from "./info-banner";
import { JobTypes } from "./job-types";
import { PriceTable } from "./price-table";
import { RecentWork } from "./recent-work";
import { RequestSection, type RequestKind } from "./request-section";
import { ServiceHeader } from "./service-header";
import { ServicePickers } from "./service-pickers";

type Block =
  | "occasions"
  | "options"
  | "prices"
  | "recentWork"
  | "tip"
  | "jobTypes"
  | "reloadPickers"
  | "closedNote"
  | `request:${RequestKind}`;

// Section order per service, following its Figma screen. New services use the default.
const layouts: Record<string, Block[]> = {
  invitations: ["occasions", "recentWork", "options", "request:quote"],
  certificates: ["occasions", "options", "prices", "recentWork", "request:quote"],
  "photocopy-laminating": ["tip", "prices", "request:file", "closedNote"],
  "other-printing": ["jobTypes", "request:custom"],
  "mobile-reload": ["tip", "reloadPickers", "request:reload", "closedNote"],
};
const defaultLayout: Block[] = ["occasions", "options", "prices", "recentWork", "request:quote"];

export async function ServicePage({ service }: { service: ServiceDetail }) {
  const [t, tGallery] = await Promise.all([
    getTranslations("services"),
    getTranslations("gallery"),
  ]);
  const { config } = service;
  const options = (slugs: string[]) =>
    slugs.map((slug) => ({ value: slug, label: optionLabel(tGallery, slug) }));
  const specGroups: PickerGroup[] = [
    { key: "size", legend: t("detail.size"), options: options(config.sizes) },
    { key: "paper", legend: t("detail.paper"), options: options(config.papers) },
    {
      key: "finish",
      legend: t("detail.finish"),
      options: config.finishes.length > 0 ? options(["none", ...config.finishes]) : [],
    },
  ];
  // The occasion chips and spec pickers whose URL choices the quote form sends along.
  const optionKeys = [
    { key: "occasion", values: config.occasions },
    ...specGroups.map((g) => ({ key: g.key, values: g.options.map((o) => o.value) })),
  ].filter((k) => k.values.length > 0);
  const unit =
    config.priceUnit && t.has(`units.${config.priceUnit}`) ? t(`units.${config.priceUnit}`) : null;
  const isReload = service.slug === "mobile-reload";

  const render = (block: Block) => {
    switch (block) {
      case "occasions":
        return (
          <ServicePickers
            groups={[
              {
                key: "occasion",
                legend: t("detail.occasion"),
                hideLegend: true,
                options: options(config.occasions),
              },
            ]}
          />
        );
      case "options":
        if (specGroups.every((g) => g.options.length === 0)) return null;
        return (
          <PageSection id="options" title={t("detail.options")}>
            <Card className="flex flex-col gap-5 p-4">
              <ServicePickers groups={specGroups} />
              <p className="text-body text-text-secondary">
                {config.fromCents !== null && unit
                  ? t("detail.optionsNote", {
                      price: formatLKR(config.fromCents, { cents: "auto" }),
                      unit,
                    })
                  : t("detail.optionsNoteNoPrice")}
              </p>
            </Card>
          </PageSection>
        );
      case "prices":
        return config.priceTables.map((table) => (
          <PriceTable key={table.key} tableKey={table.key} rows={table.rows} />
        ));
      case "recentWork":
        return <RecentWork serviceSlug={service.slug} />;
      case "tip":
        return t.has(`tips.${service.slug}`) ? (
          <InfoBanner icon={isReload ? <Info /> : <Zap />}>{t(`tips.${service.slug}`)}</InfoBanner>
        ) : null;
      case "jobTypes":
        return <JobTypes types={config.types} />;
      case "reloadPickers":
        return (
          <ServicePickers
            className="gap-8"
            groups={[
              {
                key: "network",
                legend: t("reload.network"),
                headingLegend: true,
                variant: "card",
                options: config.providers.map((p) => ({
                  value: p,
                  label: t.has(`reload.providers.${p}`)
                    ? t(`reload.providers.${p}`)
                    : humanizeSlug(p),
                })),
              },
              {
                key: "amount",
                legend: t("reload.amount"),
                headingLegend: true,
                options: [
                  ...config.presetAmountsCents.map((cents) => ({
                    value: String(cents),
                    label: formatLKR(cents, { cents: "auto" }),
                  })),
                  { value: "other", label: t("reload.other") },
                ],
              },
            ]}
          />
        );
      case "closedNote":
        return <ClosedDaysNote kind={isReload ? "reloads" : "requests"} />;
      default:
        return (
          <RequestSection
            kind={block.slice("request:".length) as RequestKind}
            service={service}
            optionKeys={optionKeys}
          />
        );
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <ServiceHeader title={service.name} summary={service.summary} />
      {(layouts[service.slug] ?? defaultLayout).map((block) => (
        <Fragment key={block}>{render(block)}</Fragment>
      ))}
    </div>
  );
}
