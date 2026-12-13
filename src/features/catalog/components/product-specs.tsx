import { getTranslations } from "next-intl/server";
import { PageSection } from "@/components/shared/page-section";
import { Card } from "@/components/ui/card";
import { humanizeSlug } from "@/features/gallery/labels";
import type { ProductDetail } from "../types";

/** "Details" table: only the facts this product actually has. */
export async function ProductSpecs({ product }: { product: ProductDetail }) {
  const [t, tShop] = await Promise.all([getTranslations("product"), getTranslations("shop")]);
  const rows: [label: string, value: string][] = [
    [t("spec.type"), t(`types.${product.kind}`)],
    [t("spec.category"), product.category.name],
  ];
  if (product.grade) rows.push([t("spec.grade"), humanizeSlug(product.grade)]);
  if (product.subject) rows.push([t("spec.subject"), humanizeSlug(product.subject)]);
  if (product.year) rows.push([t("spec.year"), String(product.year)]);
  if (product.medium) {
    rows.push([
      t("spec.medium"),
      tShop("filters.mediumValue", { medium: humanizeSlug(product.medium) }),
    ]);
  }

  return (
    <PageSection id="details" title={t("details")}>
      {product.description && (
        <p className="text-body-lg text-text-secondary">{product.description}</p>
      )}
      <Card className="px-4">
        <dl className="divide-y divide-border">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-body-lg text-text-secondary">{label}</dt>
              <dd className="text-right text-body-lg text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </PageSection>
  );
}
