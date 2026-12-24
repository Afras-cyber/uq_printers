"use client";

import { MessageCircle, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { CopyButton } from "@/features/admin/orders/components/copy-button";
import { whatsappHref } from "@/lib/whatsapp";

/**
 * Call, WhatsApp chat for a question, copy the number (§8.12 quick actions). WhatsApp uses
 * the customer's second number when staff set one. Orders never go through WhatsApp.
 */
export function QuickActions({
  phone,
  whatsapp,
  name,
  compact = false,
}: {
  phone: string;
  whatsapp: string | null;
  name: string;
  compact?: boolean;
}) {
  const t = useTranslations("admin.customers.actions");
  const size = compact ? "sm" : "md";
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={`tel:${phone}`}
        className={buttonVariants({ variant: "secondary", size })}
        aria-label={t("callLabel", { name })}
      >
        <Phone aria-hidden="true" />
        {t("call")}
      </a>
      <a
        href={whatsappHref(undefined, whatsapp ?? phone)}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ variant: "whatsapp", size })}
        aria-label={t("whatsappLabel", { name })}
      >
        <MessageCircle aria-hidden="true" />
        {t("whatsapp")}
      </a>
      {!compact && <CopyButton value={phone} label={t("copy")} />}
    </div>
  );
}
