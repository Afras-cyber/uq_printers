import { CircleAlert, ReceiptText } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PaymentReview } from "@/features/admin/orders/components/payment-review";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { listSlipQueue } from "../queries";
import { SlipPreview } from "./slip-preview";

/** /admin/payments: every slip waiting for review, oldest first (Plan §8.6, §11.2). */
export async function SlipsView() {
  const [rows, t, to] = await Promise.all([
    listSlipQueue(),
    getTranslations("admin.payments"),
    getTranslations("admin.orders"),
  ]);

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-center">
        <ReceiptText aria-hidden="true" className="size-8 text-text-secondary" />
        <h2 className="text-h3 text-text-primary">{t("empty.title")}</h2>
        <p className="text-body text-text-secondary">{t("empty.description")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-text-secondary" aria-live="polite">
        {t("count", { count: rows.length })}
      </p>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => {
          const mismatch = row.amountCents !== row.order.totalCents;
          return (
            <li
              key={row.paymentId}
              data-slip-order={row.order.code}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  href={`/admin/orders/${row.order.id}`}
                  className="text-h3 text-text-primary underline-offset-4 hover:underline"
                >
                  {row.order.code}
                </Link>
                <span className="text-body text-text-secondary">
                  {to(`kind.${row.order.kind as "shop"}`)}
                </span>
              </div>
              <p className="text-body text-text-primary">{row.order.name}</p>
              {row.slip?.url ? (
                <SlipPreview url={row.slip.url} mime={row.slip.mime} code={row.order.code} />
              ) : (
                <p className="text-body text-danger">{to("files.unavailable")}</p>
              )}
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-body">
                <dt className="text-text-secondary">{t("due")}</dt>
                <dd className="text-right font-semibold tabular-nums">
                  {formatLKR(row.amountCents)}
                </dd>
                <dt className="text-text-secondary">{t("uploaded")}</dt>
                <dd className="text-right">{formatInShopTime(row.uploadedAt, "d MMM, h:mm a")}</dd>
              </dl>
              {mismatch && (
                <p className="flex items-start gap-1.5 text-body font-medium text-warning">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {t("mismatch", { total: formatLKR(row.order.totalCents) })}
                </p>
              )}
              <PaymentReview
                paymentId={row.paymentId}
                code={row.order.code}
                amount={formatLKR(row.amountCents)}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
