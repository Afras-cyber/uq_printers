"use client";

import { createContext, useContext, type ReactNode } from "react";
import { publicEnv } from "@/lib/env";

const WhatsAppNumber = createContext<string>(publicEnv.NEXT_PUBLIC_WHATSAPP_NUMBER);

/** The number from /admin/settings/shop; the env value covers an empty setting. */
export function WhatsAppNumberProvider({
  number,
  children,
}: {
  number: string | null;
  children: ReactNode;
}) {
  return (
    <WhatsAppNumber value={number ?? publicEnv.NEXT_PUBLIC_WHATSAPP_NUMBER}>
      {children}
    </WhatsAppNumber>
  );
}

export const useWhatsAppNumber = () => useContext(WhatsAppNumber);
