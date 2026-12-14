import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";
import type { TotalsPreview } from "../pricing";

type OrderSummaryProps = {
  preview: TotalsPreview;
  /** False in the cart: delivery is picked at checkout, so the total excludes it. */
  deliveryChosen: boolean;
  /** Totals on screen may be stale while a newer preview is on its way. */
  isUpdating: boolean;
};

function Row({
  label,
  children,
  strong,
}: {
  label: string;
  children: ReactNode;
  /** The total: bold, with a divider above. */
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4",
        strong && "border-t border-border pt-3",
      )}
    >
      <dt
        className={strong ? "text-body-lg font-semibold text-text-primary" : "text-text-secondary"}
      >
        {label}
      </dt>
      <dd className={cn("text-right", strong && "text-price")}>{children}</dd>
    </div>
  );
}

/** Server-computed price lines (Plan §10 "Checkout price lines"). Display only. */
export function OrderSummary({ preview, deliveryChosen, isUpdating }: OrderSummaryProps) {
  const t = useTranslations("cart.summary");
  const money = (cents: number) => formatLKR(cents, { cents: "auto" });

  let delivery: string;
  if (!deliveryChosen) delivery = t("deliveryAtCheckout");
  else if (preview.freeDelivery) delivery = t("deliveryFree");
  else if (preview.deliveryFeePending) delivery = t("deliveryPending");
  else delivery = money(preview.deliveryFeeCents);

  const excludesDelivery = !deliveryChosen || preview.deliveryFeePending;

  return (
    <Card className="p-5">
      <h2 className="sr-only">{t("heading")}</h2>
      <dl
        aria-busy={isUpdating}
        className={cn(
          "flex flex-col gap-3 text-body-lg transition-opacity",
          isUpdating && "opacity-60",
        )}
      >
        <Row label={t("subtotal")}>{money(preview.subtotalCents)}</Row>
        {preview.discountCents > 0 && (
          <Row label={t("savings")}>
            <span className="font-medium text-success">
              {t("savingsAmount", { amount: money(preview.discountCents) })}
            </span>
          </Row>
        )}
        <Row label={t("delivery")}>{delivery}</Row>
        {preview.codFeeCents > 0 && <Row label={t("codFee")}>{money(preview.codFeeCents)}</Row>}
        <Row label={excludesDelivery ? t("totalExclDelivery") : t("total")} strong>
          {money(preview.totalCents)}
        </Row>
      </dl>
      <p role="status" className="sr-only">
        {isUpdating ? t("updating") : ""}
      </p>
    </Card>
  );
}
