import { Clock } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { getShopStatus } from "@/features/shop-status/queries";
import { nextOpenDay } from "@/features/shop-status/summary";
import type { ShopStatus } from "@/features/shop-status/types";

/**
 * Checkout notice while the shop is closed (Checkout – Light.png): orders are still taken and
 * handled when the shop opens. Renders nothing when open. Dynamic: render inside <Suspense>.
 */
export async function ClosedNotice() {
  let status: ShopStatus;
  try {
    status = await getShopStatus();
  } catch (error) {
    // A notice must not take checkout down; Next.js' prerender signals still pass through.
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
  if (status.isOpen) return null;

  const [t, ts, format] = await Promise.all([
    getTranslations("checkout"),
    getTranslations("shopStatus"),
    getFormatter(),
  ]);

  let opens: string | null = null;
  if (status.nextOpenAt) {
    const at = format.dateTime(new Date(status.nextOpenAt), { hour: "numeric", minute: "2-digit" });
    // getShopStatus() already opted into request time with connection().
    const day = nextOpenDay(status.nextOpenAt, new Date());
    opens =
      day === "today"
        ? ts("opensToday", { time: at })
        : day === "tomorrow"
          ? ts("opensTomorrow", { time: at })
          : ts("opensOn", {
              day: format.dateTime(new Date(status.nextOpenAt), { weekday: "long" }),
              time: at,
            });
  }

  return (
    <p
      data-closed-notice=""
      className="flex items-start gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-body text-text-primary"
    >
      <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
      <span>{opens ? t("closedOpens", { opens }) : t("closed")}</span>
    </p>
  );
}
