import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import { cacheTags } from "@/lib/cache-tags";
import { shopDateKey } from "@/lib/dates";
import { QueryError } from "@/lib/query-error";
import { createPublicClient } from "@/lib/supabase/public";
import { toShopInfo, toShopStatus } from "./mappers";
import type { ShopInfo, ShopStatus } from "./types";

/**
 * Live open/closed state. Not cached: it depends on the current time, so render it inside
 * <Suspense> (TopBar pill, ShopStatus banner, checkout notice). Deduplicated per request
 * with React `cache`, so the pill and the banner share one RPC call.
 */
export const getShopStatus = cache(async (): Promise<ShopStatus> => {
  await connection();
  const { data, error } = await createPublicClient().rpc("get_shop_status").single();
  if (error) throw new QueryError("getShopStatus", error);
  return toShopStatus(data);
});

/** Contact details, weekly hours and upcoming closures ("Visit us", footer, checkout). */
export async function getShopInfo(): Promise<ShopInfo> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.shopInfo);

  const supabase = createPublicClient();
  const [settings, hours, closures] = await Promise.all([
    supabase
      .from("shop_settings")
      .select(
        "shop_name, phone, whatsapp_number, email, address, courier_fee_hint, quote_valid_days, unpaid_expiry_days, customer_retention_years, reload_min_cents, reload_max_cents",
      )
      .maybeSingle(),
    supabase.from("opening_hours").select("weekday, opens, closes, is_closed").order("weekday"),
    supabase
      .from("closures")
      .select("date, reason, kind")
      .gte("date", shopDateKey())
      .order("date")
      .limit(10),
  ]);
  if (settings.error) throw new QueryError("getShopInfo.settings", settings.error);
  if (hours.error) throw new QueryError("getShopInfo.hours", hours.error);
  if (closures.error) throw new QueryError("getShopInfo.closures", closures.error);

  return toShopInfo(settings.data, hours.data, closures.data);
}
