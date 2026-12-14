import { Check, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { hasOrderAccess } from "@/lib/cookies";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { getConfirmedOrder } from "../queries";
import type { ConfirmedOrder } from "../types";
import { CopyCodeButton } from "./copy-code-button";

type StepKey =
  "confirm" | "deliverCod" | "pickupCod" | "courierFee" | "payBank" | "payBankAfterFee" | "track";

/** Next steps by payment and fulfilment (Plan §8.2 / §8.4). */
export function nextSteps(
  order: Pick<ConfirmedOrder, "paymentMethod" | "fulfilment" | "deliveryFeePending">,
): StepKey[] {
  if (order.paymentMethod === "cod") {
    return ["confirm", order.fulfilment === "pickup" ? "pickupCod" : "deliverCod", "track"];
  }
  return order.deliveryFeePending
    ? ["courierFee", "payBankAfterFee", "track"]
    : ["payBank", "confirm", "track"];
}

function Row({
  label,
  children,
  strong,
  divider,
}: {
  label: string;
  children: ReactNode;
  strong?: boolean;
  /** Line above the row, between the item, delivery and total groups. */
  divider?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4",
        divider && "border-t border-border pt-3",
      )}
    >
      <dt
        className={strong ? "text-body-lg font-semibold text-text-primary" : "text-text-secondary"}
      >
        {label}
      </dt>
      <dd className={strong ? "text-price" : "text-right text-text-primary"}>{children}</dd>
    </div>
  );
}

/**
 * /order/[code]/confirmed (Order confirmation – Light.png). Only for the browser holding the
 * signed `up_order_{code}` cookie set by `placeShopOrder`. Dynamic: render inside <Suspense>.
 */
export async function OrderConfirmation({ code }: { code: string }) {
  // Request time first: the token check reads the clock.
  await connection();
  const t = await getTranslations("order.confirmed");
  const order = (await hasOrderAccess(code)) ? await getConfirmedOrder(code) : null;

  if (!order) {
    return (
      <Card className="flex flex-col items-center gap-4 px-6 py-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-alt text-accent">
          <LockKeyhole aria-hidden="true" className="size-8" />
        </span>
        <h1 className="text-h2 text-text-primary">{t("noAccessTitle")}</h1>
        <p className="max-w-md text-body-lg text-text-secondary">{t("noAccessBody")}</p>
        <Link href="/track" className={buttonVariants()}>
          {t("track")}
        </Link>
      </Card>
    );
  }

  const tp = await getTranslations("checkout.payment");
  const money = (cents: number) => formatLKR(cents, { cents: "auto" });
  const delivery =
    order.fulfilment === "pickup"
      ? t("deliveryPickup")
      : order.fulfilment === "courier"
        ? order.deliveryFeePending
          ? t("deliveryCourier")
          : (order.areaName ?? "")
        : order.paymentMethod === "cod"
          ? t("deliveryAreaCod", { area: order.areaName ?? "" })
          : (order.areaName ?? "");
  const needsSlip = order.paymentMethod === "bank_transfer" && order.status === "awaiting_payment";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <header className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-success-soft">
          <span className="flex size-12 items-center justify-center rounded-full bg-success text-on-brand">
            <Check aria-hidden="true" className="size-7" strokeWidth={3} />
          </span>
        </span>
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("intro")}</p>
      </header>

      <section
        aria-labelledby="order-id-label"
        className="flex flex-col items-center gap-2 rounded-2xl border border-brand bg-brand-soft px-5 py-6 text-center"
      >
        <h2
          id="order-id-label"
          className="text-small font-semibold tracking-wide text-accent uppercase"
        >
          {t("idLabel")}
        </h2>
        <p className="flex items-center gap-3">
          <span data-order-code="" className="text-h1 font-bold text-text-primary">
            {order.code}
          </span>
          <CopyCodeButton code={order.code} label={t("copy")} copied={t("copied")} />
        </p>
        <p className="text-body text-text-secondary">
          {t("keepId", { phone: formatPhone(order.phone) })}
        </p>
      </section>

      <section aria-labelledby="order-summary" className="flex flex-col gap-3">
        <h2 id="order-summary" className="text-h3 text-text-primary">
          {t("summaryHeading")}
        </h2>
        <Card className="p-5">
          <dl className="flex flex-col gap-3 text-body-lg">
            {order.items.map((item, i) => (
              <Row key={i} label={t("line", { name: item.name, qty: item.qty })}>
                {money(item.lineTotalCents)}
              </Row>
            ))}
            {order.discountCents > 0 && (
              <Row label={t("savings")}>
                <span className="font-medium text-success">
                  {t("savingsAmount", { amount: money(order.discountCents) })}
                </span>
              </Row>
            )}
            <Row label={t("delivery")} divider>
              {delivery}
            </Row>
            {order.deliveryFeeCents > 0 && (
              <Row label={t("deliveryFee")}>{money(order.deliveryFeeCents)}</Row>
            )}
            {order.codFeeCents > 0 && <Row label={t("codFee")}>{money(order.codFeeCents)}</Row>}
            <Row label={t("payment")}>{order.paymentMethod === "cod" ? tp("cod") : tp("bank")}</Row>
            <Row
              label={order.deliveryFeePending ? t("totalExclDelivery") : t("total")}
              strong
              divider
            >
              {money(order.totalCents)}
            </Row>
          </dl>
        </Card>
      </section>

      <section aria-labelledby="order-next" className="flex flex-col gap-3">
        <h2 id="order-next" className="text-h3 text-text-primary">
          {t("nextHeading")}
        </h2>
        <Card className="p-5">
          <ol className="flex flex-col gap-5">
            {nextSteps(order).map((step, i) => (
              <li key={step} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-body-lg font-semibold text-accent"
                >
                  {i + 1}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-body-lg font-medium text-text-primary">
                    {t(`steps.${step}.title`)}
                  </span>
                  <span className="text-body text-text-secondary">{t(`steps.${step}.body`)}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <div className="flex flex-col gap-3">
        {needsSlip && (
          <Link href={`/order/${order.code}/payment`} className={buttonVariants({ block: true })}>
            {t("uploadSlip")}
          </Link>
        )}
        <WhatsAppButton block message={t("chatMessage", { code: order.code })}>
          {t("chat")}
        </WhatsAppButton>
        <Link
          href="/track"
          className={buttonVariants({ variant: needsSlip ? "secondary" : "primary", block: true })}
        >
          {t("track")}
        </Link>
        <Link href="/shop" className={buttonVariants({ variant: "secondary", block: true })}>
          {t("continue")}
        </Link>
        <p className="text-center text-small text-text-secondary">{t("question")}</p>
      </div>
    </div>
  );
}

export function OrderConfirmationSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <span className="sr-only">{label}</span>
      <Skeleton className="mx-auto size-20 rounded-full" />
      <Skeleton className="mx-auto h-10 w-56" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
