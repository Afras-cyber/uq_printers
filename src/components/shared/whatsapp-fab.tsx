"use client";

import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { whatsappHref } from "@/lib/whatsapp";
import { useWhatsAppNumber } from "./whatsapp-number";

// Questions only; hidden where it would compete with placing the order.
const HIDDEN_ON = ["/cart", "/checkout"];

// Whether to show it depends on the URL; on dynamic routes it streams in after the shell.
export function WhatsAppFab() {
  return (
    <Suspense>
      <LiveWhatsAppFab />
    </Suspense>
  );
}

function LiveWhatsAppFab() {
  const pathname = usePathname();
  const t = useTranslations();
  const number = useWhatsAppNumber();

  if (HIDDEN_ON.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return null;

  return (
    <a
      href={whatsappHref(t("shell.whatsappFabMessage"), number)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${t("shell.whatsappFab")} ${t("common.opensInNewTab")}`}
      // Sits above the mobile BottomNav (min-h-14 + safe area); bottom corner on md+.
      // globals.css lifts it above the floating cart bar while that bar is shown.
      data-whatsapp-fab=""
      className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 inline-flex size-14 items-center justify-center rounded-full bg-whatsapp text-on-whatsapp shadow-elevated transition-opacity hover:opacity-90 md:right-6 md:bottom-6"
    >
      <MessageCircle aria-hidden="true" className="size-6" />
    </a>
  );
}
