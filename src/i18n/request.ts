import { getRequestConfig } from "next-intl/server";
import { SHOP_TIME_ZONE } from "@/lib/dates";
import enMessages from "@/messages/en.json";

export default getRequestConfig(async () => {
  // Static locale: reading cookies() here would make every route dynamic under
  // cacheComponents. Switch to a NEXT_LOCALE cookie once a second locale ships (ADR-002).
  const locale = "en";
  return {
    locale,
    messages: enMessages,
    // Dates and times are always shown in shop time, whatever the server or browser zone.
    timeZone: SHOP_TIME_ZONE,
  };
});
