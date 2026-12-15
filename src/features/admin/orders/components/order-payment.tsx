import { FileSearch } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import type { OrderDetail } from "../queries";
import { DetailSection } from "./detail-section";
import { PaymentReview } from "./payment-review";

/** Payment rows (latest first) with the slip and, while under review, confirm / reject. */
export function OrderPayment({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders");
  const { order, payments, files, staffNames } = detail;

  return (
    <DetailSection title={t("payment.title")} id="order-payment">
      {payments.length === 0 && (
        <p className="text-body text-text-secondary">{t("payment.none")}</p>
      )}
      <ul className="flex flex-col gap-4">
        {payments.map((payment, index) => {
          const slip = files.find((f) => f.id === payment.slip_file_id);
          const reviewable =
            index === 0 && payment.status === "slip_uploaded" && order.status === "payment_review";
          return (
            <li
              key={payment.id}
              className="flex flex-col gap-2"
              data-payment-status={payment.status}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-body-lg font-medium text-text-primary">
                  {t(`method.${payment.method}`)}
                </span>
                <span className="text-body-lg tabular-nums">{formatLKR(payment.amount_cents)}</span>
              </div>
              <p className="text-body text-text-secondary">
                {t(`payment.status.${payment.status}`)}
              </p>
              {payment.reviewed_at && (
                <p className="text-small text-text-secondary">
                  {t("payment.reviewed", {
                    name:
                      (payment.reviewed_by && staffNames[payment.reviewed_by]) ||
                      t("timeline.formerStaff"),
                    date: formatInShopTime(payment.reviewed_at, "d MMM yyyy, h:mm a"),
                  })}
                </p>
              )}
              {payment.reject_reason && (
                <p className="text-body text-danger">
                  {t("payment.rejectReason", { reason: payment.reject_reason })}
                </p>
              )}
              {slip &&
                (slip.url ? (
                  <a
                    href={slip.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className: "self-start",
                    })}
                  >
                    <FileSearch aria-hidden="true" />
                    {t("payment.viewSlip")}
                  </a>
                ) : (
                  <p className="text-body text-danger">{t("files.unavailable")}</p>
                ))}
              {reviewable && (
                <PaymentReview
                  paymentId={payment.id}
                  code={order.code}
                  amount={formatLKR(order.total_cents)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </DetailSection>
  );
}
