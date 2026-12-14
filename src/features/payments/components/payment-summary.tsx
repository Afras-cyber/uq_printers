import { CircleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/features/tracking/components/status-badge";
import type { OrderView } from "@/features/tracking/view";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";

function Row({
  label,
  children,
  strong,
}: {
  label: string;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt
        className={strong ? "text-body-lg font-semibold text-text-primary" : "text-text-secondary"}
      >
        {label}
      </dt>
      <dd className={cn("text-right", strong ? "text-price" : "text-text-primary")}>{children}</dd>
    </div>
  );
}

/** Order card at the top of Bank transfer – Upload slip – Light.png. */
export async function PaymentSummary({
  order,
  feeHint,
}: {
  order: OrderView;
  /** `shop_settings.courier_fee_hint`, e.g. "Usually Rs. 300 to 500". */
  feeHint: string | null;
}) {
  const t = await getTranslations("payment");
  const money = (cents: number) => formatLKR(cents, { cents: "auto" });
  const how = order.kind === "reload" ? "reload" : (order.fulfilment ?? "pickup");
  const subtitle = order.areaName
    ? t("fulfilmentArea", { fulfilment: t(`fulfilment.${how}`), area: order.areaName })
    : t(`fulfilment.${how}`);
  const delivery = order.fulfilment === "courier" || order.fulfilment === "local_delivery";

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="whitespace-nowrap text-h2 text-text-primary">
            {t("orderTitle", { code: order.code })}
          </h2>
          <p className="text-body text-text-secondary">{subtitle}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <dl className="flex flex-col gap-3 border-t border-border pt-4 text-body-lg">
        <Row label={t(`subtotal.${order.kind}`)}>{money(order.subtotalCents)}</Row>
        {order.discountCents > 0 && (
          <Row label={t("discount")}>
            {t("discountAmount", { amount: money(order.discountCents) })}
          </Row>
        )}
        {delivery && (
          <Row label={t(order.fulfilment === "courier" ? "courierFee" : "deliveryFee")}>
            {order.deliveryFeePending
              ? t("confirmedByTeam")
              : order.deliveryFeeCents > 0
                ? money(order.deliveryFeeCents)
                : t("free")}
          </Row>
        )}
        {order.codFeeCents > 0 && <Row label={t("codFee")}>{money(order.codFeeCents)}</Row>}
        {!order.deliveryFeePending && (
          <Row label={t("total")} strong>
            {money(order.totalCents)}
          </Row>
        )}
      </dl>
      {order.deliveryFeePending && (
        <p className="flex items-start gap-3 rounded-2xl bg-brand-soft p-4 text-body text-text-primary">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent" />
          <span>{feeHint ? t("feeNoticeHint", { hint: feeHint }) : t("feeNotice")}</span>
        </p>
      )}
    </Card>
  );
}
