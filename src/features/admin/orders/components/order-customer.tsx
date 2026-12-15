import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { formatPhone } from "@/lib/phone";
import type { OrderDetail } from "../queries";
import { CopyButton } from "./copy-button";
import { DetailSection } from "./detail-section";

/** Address fields as the checkout stores them (`line1`, `town`, …): values only, in order. */
function addressLines(address: unknown): string[] {
  if (!address || typeof address !== "object" || Array.isArray(address)) return [];
  return Object.values(address).filter(
    (v): v is string => typeof v === "string" && v.trim() !== "",
  );
}

export function OrderCustomer({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders.customer");
  const { order, customer, areaName } = detail;
  const realPhone = order.phone.startsWith("+");
  const address = addressLines(order.address);

  return (
    <DetailSection title={t("title")} id="order-customer">
      <div className="flex flex-col gap-1">
        <p className="text-body-lg font-semibold text-text-primary">{order.name}</p>
        {realPhone && <p className="text-body tabular-nums">{formatPhone(order.phone)}</p>}
        {order.email && <p className="text-body break-all text-text-secondary">{order.email}</p>}
      </div>
      {customer && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body text-text-secondary">
            {t("orders", { count: customer.orders_count })}
          </span>
          {customer.is_blocked && <Badge variant="danger">{t("blocked")}</Badge>}
          {customer.tags.map((tag) => (
            <Badge key={tag} variant="neutral">
              {tag}
            </Badge>
          ))}
        </div>
      )}
      {(address.length > 0 || areaName) && (
        <dl className="flex flex-col gap-1">
          {address.length > 0 && (
            <>
              <dt className="text-small font-medium text-text-secondary">{t("address")}</dt>
              <dd className="text-body whitespace-pre-line text-text-primary">
                {address.join("\n")}
              </dd>
            </>
          )}
          {areaName && (
            <>
              <dt className="text-small font-medium text-text-secondary">{t("area")}</dt>
              <dd className="text-body text-text-primary">{areaName}</dd>
            </>
          )}
        </dl>
      )}
      {realPhone && <CopyButton value={order.phone} label={t("copyPhone")} />}
    </DetailSection>
  );
}
