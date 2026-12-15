import { publicEnv } from "@/lib/env";

/** wa.me link for questions only — orders never go through WhatsApp. */
export function whatsappHref(message?: string, phone = publicEnv.NEXT_PUBLIC_WHATSAPP_NUMBER) {
  const url = new URL(`https://wa.me/${phone.replace(/\D/g, "")}`);
  if (message) url.searchParams.set("text", message);
  return url.toString();
}
