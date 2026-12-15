import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { StaffRole } from "@/features/admin/auth/rules";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { feeControls, type ActionableOrder } from "../next-actions";
import type { OrderDetail } from "../queries";
import { DetailSection } from "./detail-section";
import { FeeControls } from "./fee-controls";

function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={strong ? "text-body-lg font-semibold" : "text-body text-text-secondary"}>
        {label}
      </dt>
      <dd className={strong ? "text-body-lg font-semibold tabular-nums" : "text-body tabular-nums"}>
        {value}
      </dd>
    </div>
  );
}

const specValue = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : JSON.stringify(value);

/** Items (shop), quote spec + lines (quote) or the top-up (reload), then the totals. */
export function OrderSummary({
  detail,
  actionable,
  role,
}: {
  detail: OrderDetail;
  actionable: ActionableOrder;
  role: StaffRole;
}) {
  const t = useTranslations("admin.orders");
  const { order, quote, items } = detail;
  const controls = feeControls(actionable, role);
  const spec =
    quote && quote.spec && typeof quote.spec === "object" && !Array.isArray(quote.spec)
      ? Object.entries(quote.spec)
      : [];

  return (
    <DetailSection title={quote ? t("quote.title") : t("items.title")} id="order-summary">
      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-4 py-2 first:pt-0">
              <span className="flex min-w-0 flex-col">
                <span className="text-body-lg text-text-primary">{item.name}</span>
                <span className="text-body text-text-secondary">
                  {t("items.qty", { qty: item.qty, price: formatLKR(item.unit_price_cents) })}
                </span>
              </span>
              <span className="text-body-lg tabular-nums">{formatLKR(item.line_total_cents)}</span>
            </li>
          ))}
        </ul>
      )}

      {order.kind === "reload" && order.reload_provider && order.reload_phone && (
        <p className="text-body-lg text-text-primary">
          {t("items.reload")}:{" "}
          {t("items.reloadTo", {
            provider: order.reload_provider,
            phone: formatPhone(order.reload_phone),
          })}
        </p>
      )}

      {quote && (
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
            <dt className="text-body text-text-secondary">{t("quote.service")}</dt>
            <dd className="text-body text-text-primary">
              {quote.services?.name ?? quote.service_slug}
            </dd>
            {quote.gallery_designs && (
              <>
                <dt className="text-body text-text-secondary">{t("quote.design")}</dt>
                <dd className="text-body text-text-primary">{quote.gallery_designs.title}</dd>
              </>
            )}
            {spec.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-body text-text-secondary">
                  {t.has(`quote.specKey.${key}`) ? t(`quote.specKey.${key}`) : key}
                </dt>
                <dd className="text-body break-words text-text-primary">{specValue(value)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-body text-text-secondary">
            {t(`quote.status.${quote.status as "pending"}`)}
            {quote.valid_until &&
              quote.status === "sent" &&
              ` · ${t("quote.validUntil", { date: formatInShopTime(quote.valid_until, "d MMM yyyy") })}`}
          </p>
          {quote.quote_lines.length > 0 ? (
            <dl className="flex flex-col gap-1">
              {quote.quote_lines.map((line) => (
                <Row key={line.id} label={line.label} value={formatLKR(line.amount_cents)} />
              ))}
            </dl>
          ) : (
            <p className="text-body text-text-secondary">{t("quote.notPriced")}</p>
          )}
        </div>
      )}

      {order.notes && (
        <div className="rounded-lg bg-surface-alt p-3">
          <p className="text-small font-medium text-text-secondary">{t("items.customerNotes")}</p>
          <p className="text-body break-words whitespace-pre-line text-text-primary">
            {order.notes}
          </p>
        </div>
      )}

      <dl className="flex flex-col gap-1 border-t border-border pt-3" aria-label={t("fees.title")}>
        <Row label={t("fees.subtotal")} value={formatLKR(order.subtotal_cents)} />
        {order.discount_cents > 0 && (
          <Row label={t("fees.discount")} value={`− ${formatLKR(order.discount_cents)}`} />
        )}
        {order.kind !== "reload" && order.fulfilment !== "pickup" && (
          <Row
            label={t("fees.delivery")}
            value={
              order.delivery_fee_pending ? (
                <span className="font-medium text-warning">{t("fees.deliveryPending")}</span>
              ) : (
                formatLKR(order.delivery_fee_cents)
              )
            }
          />
        )}
        {order.cod_fee_cents > 0 && (
          <Row label={t("fees.cod")} value={formatLKR(order.cod_fee_cents)} />
        )}
        <Row strong label={t("fees.total")} value={formatLKR(order.total_cents)} />
      </dl>
      {order.fee_note && (
        <p className="text-small text-text-secondary">{t("fees.note", { note: order.fee_note })}</p>
      )}
      <FeeControls
        orderId={order.id}
        code={order.code}
        courierFee={controls.courierFee}
        changeFees={controls.changeFees}
        deliveryFeeCents={order.delivery_fee_cents}
        codFeeCents={order.cod_fee_cents}
      />
    </DetailSection>
  );
}
