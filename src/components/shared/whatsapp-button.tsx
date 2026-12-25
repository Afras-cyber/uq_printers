"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { whatsappHref } from "@/lib/whatsapp";
import { useWhatsAppNumber } from "./whatsapp-number";

type WhatsAppButtonProps = {
  /** Optional prefilled question. */
  message?: string;
  children?: ReactNode;
  block?: boolean;
  className?: string;
};

export function WhatsAppButton({ message, children, block, className }: WhatsAppButtonProps) {
  const t = useTranslations("common");
  const number = useWhatsAppNumber();

  return (
    <a
      href={whatsappHref(message, number)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant: "whatsapp", block }), className)}
    >
      <MessageCircle aria-hidden="true" />
      {children ?? t("whatsapp.chat")}
      <span className="sr-only">{t("opensInNewTab")}</span>
    </a>
  );
}
