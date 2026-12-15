"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";
import { acceptQuote, cancelOrder, declineQuote, sendOrderMessage } from "../actions";
import type { OrderView } from "../view";
import { AcceptQuoteDialog, AskChangesDialog, ConfirmDialog } from "./order-dialogs";
import { ProgressTimeline } from "./progress-timeline";
import { StatusBadge } from "./status-badge";

const POLL_MS = 30_000;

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

/**
 * /track/[code] (Track order – Light / Quote ready frames). Starts from the server's view and
 * refreshes every 30 s while the tab is visible (TanStack Query pauses polling when hidden).
 */
export function OrderTracker({ initial }: { initial: OrderView }) {
  const t = useTranslations("tracking");
  const tOrder = useTranslations("order.confirmed");
  const tp = useTranslations("checkout.payment");
  const format = useFormatter();
  const router = useRouter();
  const queryClient = useQueryClient();
  const queryKey = ["order-view", initial.code];
  const { data: order = initial } = useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<OrderView> => {
      const res = await fetch(`/api/orders/${initial.code}`, { signal, cache: "no-store" });
      if (!res.ok) throw new Error(`order ${res.status}`);
      return res.json();
    },
    initialData: initial,
    refetchInterval: POLL_MS,
    staleTime: POLL_MS,
  });
  const [dialog, setDialog] = useState<"accept" | "changes" | "decline" | "cancel" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const money = (cents: number) => formatLKR(cents, { cents: "auto" });
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const close = () => setDialog(null);

  const quoteOpen = order.kind === "quote" && order.canAccept && order.quote;
  const delivery =
    order.fulfilment === "pickup"
      ? t("details.pickup")
      : order.fulfilment === null
        ? null
        : order.deliveryFeePending
          ? t("details.feePending", { area: order.areaName ?? t("details.courier") })
          : order.deliveryFeeCents > 0
            ? t("details.areaFee", {
                area: order.areaName ?? "",
                fee: money(order.deliveryFeeCents),
              })
            : t("details.areaFree", { area: order.areaName ?? "" });
  const method = order.paymentMethod === "cod" ? tp("cod") : tp("bank");
  const payment =
    order.paymentMethod === null
      ? t("details.paymentLater")
      : order.payment
        ? t("details.paymentStatus", { method, status: t(`payment.${order.payment.status}`) })
        : method;
  const totalLabel = order.deliveryFeePending ? t("details.totalExclDelivery") : t("details.total");

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex items-start justify-between gap-4 p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-h2 text-text-primary">{t("orderTitle", { code: order.code })}</h2>
          <p className="text-body text-text-secondary">
            {t(order.kind === "shop" ? "placed" : "requested", { date: date(order.placedAt) })}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </Card>

      {notice && (
        <p
          role="status"
          className="rounded-2xl bg-success-soft px-4 py-3 text-body font-medium text-success"
        >
          {notice}
        </p>
      )}
      {order.payment?.status === "rejected" && order.payment.rejectReason && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-body text-danger">
          {t("slipRejected", { reason: order.payment.rejectReason })}
        </p>
      )}

      {quoteOpen && order.quote && (
        <section
          aria-labelledby="quote-ready"
          className="flex flex-col gap-4 rounded-2xl border-2 border-accent bg-surface p-5"
        >
          <h2 id="quote-ready" className="text-h3 text-text-primary">
            {t("quote.title")}
          </h2>
          <dl className="flex flex-col gap-3 text-body-lg">
            {order.quote.lines.map((line, i) => (
              <Row key={i} label={line.label}>
                {money(line.amountCents)}
              </Row>
            ))}
            {order.discountCents > 0 && (
              <Row label={t("quote.savings")}>
                <span className="font-medium text-success">
                  {t("quote.savingsAmount", { amount: money(order.discountCents) })}
                </span>
              </Row>
            )}
            {order.fulfilment !== "pickup" && (
              <Row label={t("quote.delivery")}>
                {order.deliveryFeePending
                  ? t("details.confirmedByTeam")
                  : money(order.deliveryFeeCents)}
              </Row>
            )}
            <div className="border-t border-border pt-3">
              <Row label={totalLabel} strong>
                {money(order.totalCents)}
              </Row>
            </div>
          </dl>
          {order.quote.validUntil && (
            <p className="text-small text-text-secondary">
              {t("quote.validUntil", { date: dateTime(order.quote.validUntil) })}
            </p>
          )}
          <Button block onClick={() => setDialog("accept")}>
            {t("quote.accept")}
          </Button>
          <Button variant="secondary" block onClick={() => setDialog("changes")}>
            {t("quote.changes")}
          </Button>
          <WhatsAppButton block message={tOrder("chatMessage", { code: order.code })}>
            {t("quote.question")}
          </WhatsAppButton>
          <Button
            variant="ghost"
            block
            className="text-danger"
            onClick={() => setDialog("decline")}
          >
            {t("quote.decline")}
          </Button>
        </section>
      )}

      {order.canUploadSlip && (
        <Link href={`/order/${order.code}/payment`} className={buttonVariants({ block: true })}>
          {tOrder("uploadSlip")}
        </Link>
      )}

      <section aria-labelledby="progress" className="flex flex-col gap-3">
        <h2 id="progress" className="text-h3 text-text-primary">
          {t("progress")}
        </h2>
        <Card className="p-5">
          <ProgressTimeline order={order} />
        </Card>
      </section>

      <section aria-labelledby="details" className="flex flex-col gap-3">
        <h2 id="details" className="text-h3 text-text-primary">
          {t("details.heading")}
        </h2>
        <Card className="p-5">
          <dl className="flex flex-col gap-3 text-body-lg">
            {order.items.map((item, i) => (
              <Row key={i} label={t("details.line", { name: item.name, qty: item.qty })}>
                {money(item.lineTotalCents)}
              </Row>
            ))}
            {order.quote && (
              <Row label={t("details.item")}>
                {order.quote.quantity
                  ? t("details.line", { name: order.quote.serviceName, qty: order.quote.quantity })
                  : order.quote.serviceName}
              </Row>
            )}
            {order.reload && (
              <Row label={t("details.reload")}>
                {t("details.reloadLine", {
                  provider: order.reload.provider,
                  phone: order.reload.phone,
                })}
              </Row>
            )}
            {delivery && <Row label={t("details.delivery")}>{delivery}</Row>}
            {order.courierName && order.trackingNumber && (
              <Row label={t("details.courierTracking")}>
                {t("details.courierLine", {
                  courier: order.courierName,
                  number: order.trackingNumber,
                })}
              </Row>
            )}
            <Row label={t("details.payment")}>{payment}</Row>
            {order.totalCents > 0 && (
              <div className="border-t border-border pt-3">
                <Row label={totalLabel} strong>
                  {money(order.totalCents)}
                </Row>
              </div>
            )}
          </dl>
        </Card>
      </section>

      {order.messages.length > 0 && (
        <section aria-labelledby="messages" className="flex flex-col gap-3">
          <h2 id="messages" className="text-h3 text-text-primary">
            {t("messages.heading")}
          </h2>
          <ol className="flex flex-col gap-3">
            {order.messages.map((m, i) => (
              <li
                key={i}
                className={cn(
                  "flex max-w-[85%] flex-col gap-1 rounded-2xl px-4 py-3",
                  m.fromStaff ? "self-start bg-surface-alt" : "self-end bg-brand-soft",
                )}
              >
                <span className="text-small font-medium text-text-secondary">
                  {t("messages.meta", {
                    who: m.fromStaff ? t("messages.shop") : t("messages.you"),
                    at: dateTime(m.at),
                  })}
                </span>
                <span className="text-body-lg whitespace-pre-wrap text-text-primary">{m.body}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <Card className="flex flex-col gap-3 bg-surface-alt p-5">
        <p className="text-body-lg font-medium text-text-primary">{t("questions")}</p>
        <WhatsAppButton block message={tOrder("chatMessage", { code: order.code })}>
          {t("chat")}
        </WhatsAppButton>
        {order.canCancel && !quoteOpen && (
          <Button variant="ghost" block className="text-danger" onClick={() => setDialog("cancel")}>
            {t("cancel.open")}
          </Button>
        )}
      </Card>

      <AcceptQuoteDialog
        open={dialog === "accept"}
        onOpenChange={(open) => setDialog(open ? "accept" : null)}
        codAvailable={order.codAvailable}
        submit={(paymentMethod) => acceptQuote({ code: order.code, paymentMethod })}
        onDone={(res) => {
          close();
          if (res.data.status === "awaiting_payment") router.push(`/order/${order.code}/payment`);
          else {
            setNotice(t("accept.done"));
            void refresh();
          }
        }}
      />
      <AskChangesDialog
        open={dialog === "changes"}
        onOpenChange={(open) => setDialog(open ? "changes" : null)}
        submit={(body) => sendOrderMessage({ code: order.code, body })}
        onDone={() => {
          close();
          setNotice(t("changes.done"));
          void refresh();
        }}
      />
      <ConfirmDialog
        kind="decline"
        open={dialog === "decline"}
        onOpenChange={(open) => setDialog(open ? "decline" : null)}
        submit={() => declineQuote({ code: order.code })}
        onDone={() => {
          close();
          setNotice(t("decline.done"));
          void refresh();
        }}
      />
      <ConfirmDialog
        kind="cancel"
        open={dialog === "cancel"}
        onOpenChange={(open) => setDialog(open ? "cancel" : null)}
        submit={(reason) => cancelOrder({ code: order.code, reason })}
        onDone={() => {
          close();
          setNotice(t("cancel.done"));
          void refresh();
        }}
      />
    </div>
  );
}
