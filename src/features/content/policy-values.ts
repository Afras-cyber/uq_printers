import type { getFormatter, getTranslations } from "next-intl/server";
import { formatClosedDays } from "@/features/shop-status/format";
import { getShopInfo } from "@/features/shop-status/queries";
import { summarizeHours } from "@/features/shop-status/summary";

type Formatter = Awaited<ReturnType<typeof getFormatter>>;
type ContentT = Awaited<ReturnType<typeof getTranslations<"content">>>;

/**
 * ICU values for policy copy, read from shop_settings / opening_hours so the FAQ and legal
 * pages always state the same numbers the database enforces.
 */
export async function getPolicyValues(format: Formatter, t: ContentT) {
  const info = await getShopInfo();
  const { closedDays } = summarizeHours(info.hours);
  return {
    quoteDays: info.quoteValidDays,
    unpaidDays: info.unpaidExpiryDays,
    retentionYears: info.customerRetentionYears,
    courierHint: info.courierFeeHint ?? t("courierHintFallback"),
    closedDays: formatClosedDays(format, closedDays),
  };
}

export type PolicyValues = Awaited<ReturnType<typeof getPolicyValues>>;
