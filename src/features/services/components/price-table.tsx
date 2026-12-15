import { getTranslations } from "next-intl/server";
import { PageSection } from "@/components/shared/page-section";
import { Card } from "@/components/ui/card";
import type { PriceRow } from "@/features/catalog/service-config";
import { humanizeSlug } from "@/features/gallery/labels";
import { formatLKR } from "@/lib/money";

/** One price list from services.config (e.g. photocopying), with its heading and note. */
export async function PriceTable({ tableKey, rows }: { tableKey: string; rows: PriceRow[] }) {
  const t = await getTranslations("services");
  const known = t.has(`priceTables.${tableKey}.title`);
  const unitLabel = (unit: string) => (t.has(`units.${unit}`) ? t(`units.${unit}`) : unit);

  return (
    <PageSection
      id={`prices-${tableKey}`}
      title={known ? t(`priceTables.${tableKey}.title`) : humanizeSlug(tableKey)}
    >
      <Card className="px-4">
        <dl className="divide-y divide-border">
          {rows.map((row) => {
            const price = formatLKR(row.cents, { cents: "auto" });
            return (
              <div key={row.label} className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-body-lg text-text-secondary">{row.label}</dt>
                <dd className="text-price whitespace-nowrap text-text-primary">
                  {row.unit
                    ? t("priceTables.perUnit", { price, unit: unitLabel(row.unit) })
                    : price}
                </dd>
              </div>
            );
          })}
        </dl>
      </Card>
      {known && t.has(`priceTables.${tableKey}.note`) && (
        <p className="-mt-1 text-body text-text-secondary">{t(`priceTables.${tableKey}.note`)}</p>
      )}
    </PageSection>
  );
}
