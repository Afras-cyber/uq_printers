import { ArrowLeft, MessageCircle, Phone, Printer } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/features/tracking/components/status-badge";
import { formatInShopTime } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { whatsappHref } from "@/lib/whatsapp";
import type { OrderDetail } from "../queries";
import { CopyButton } from "./copy-button";

const DATE = "d MMM yyyy, h:mm a";

/** Code, status and the quick contact buttons (Plan §11.1 "Quick actions"). */
export function OrderHeader({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders");
  const { order } = detail;
  const realPhone = order.phone.startsWith("+");

  return (
    <header className="flex flex-col gap-3">
      <Link
        href="/admin/orders"
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg text-body font-medium text-text-secondary hover:text-text-primary print:hidden"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t("header.back")}
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="text-h1 text-text-primary">{order.code}</h1>
        <StatusBadge status={order.status} />
        <Badge variant="neutral">{t(`kind.${order.kind}`)}</Badge>
      </div>
      <p className="text-body text-text-secondary">
        {t("header.placed", { date: formatInShopTime(order.placed_at, DATE) })}
        {order.fulfilment && <> · {t(`fulfilment.${order.fulfilment}`)}</>}
        {" · "}
        {order.payment_method ? t(`method.${order.payment_method}`) : t("method.none")}
      </p>
      {order.expires_at && (
        <p className="text-body font-medium text-warning">
          {t("header.expires", { date: formatInShopTime(order.expires_at, DATE) })}
        </p>
      )}
      <div className="flex flex-wrap gap-2 print:hidden">
        {realPhone && (
          <a
            href={`tel:${order.phone}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Phone aria-hidden="true" />
            <span className="sr-only">{t("customer.call", { name: order.name })}: </span>
            {formatPhone(order.phone)}
          </a>
        )}
        {realPhone && (
          <a
            href={whatsappHref(undefined, order.phone)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "whatsapp", size: "sm" })}
          >
            <MessageCircle aria-hidden="true" />
            {t("customer.whatsapp")}
          </a>
        )}
        <CopyButton value={order.code} label={t("customer.copyCode")} />
        <Link
          href={`/admin/orders/${order.id}/print`}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Printer aria-hidden="true" />
          {t("header.print")}
        </Link>
      </div>
    </header>
  );
}
