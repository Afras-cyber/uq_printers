import { getFormatter, getTranslations } from "next-intl/server";
import { ShopStatus } from "@/components/shared/shop-status";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { getShopStatus } from "../queries";
import { nextOpenDay } from "../summary";

/** Live open/closed banner (Plan §8.3). Dynamic: render inside <Suspense>. */
export async function ShopStatusBanner({ className }: { className?: string }) {
  const [status, t, format] = await Promise.all([
    getShopStatus(),
    getTranslations("shopStatus"),
    getFormatter(),
  ]);
  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: "numeric", minute: "2-digit" });

  if (status.isOpen) {
    return (
      <ShopStatus
        isOpen
        title={t("openTitle", { time: time(status.closesAt) })}
        message={t("openMessage")}
        className={className}
      />
    );
  }

  const title =
    status.reason === "closure" && status.message
      ? t("closureWithNote", { note: status.message })
      : t(`closedTitle.${status.reason}`);

  let opens: string | null = null;
  if (status.nextOpenAt) {
    // getShopStatus() already opted into request time with connection().
    const day = nextOpenDay(status.nextOpenAt, new Date());
    const at = time(status.nextOpenAt);
    opens =
      day === "today"
        ? t("opensToday", { time: at })
        : day === "tomorrow"
          ? t("opensTomorrow", { time: at })
          : t("opensOn", {
              day: format.dateTime(new Date(status.nextOpenAt), { weekday: "long" }),
              time: at,
            });
  }
  // An emergency message is the staff's own explanation; show it before the next opening.
  const note = status.reason === "emergency" ? status.message : null;
  const message = [note, opens, t("stillOrder")].filter(Boolean).join(" ");

  return <ShopStatus isOpen={false} title={title} message={message} className={className} />;
}

export function ShopStatusBannerSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-[4.75rem] rounded-2xl", className)} />;
}
