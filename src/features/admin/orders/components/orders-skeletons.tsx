import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/** Loading states shaped like the page (Plan §11.6: skeletons, not spinners). */
export function OrdersListSkeleton() {
  const t = useTranslations("admin.orders");
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-12 w-full" />
      <div className="flex gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-28 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-28 rounded-2xl md:h-14" />
      ))}
    </div>
  );
}

export function OrderDetailSkeleton() {
  const t = useTranslations("admin.orders");
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-6 w-72" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex flex-col gap-4 lg:order-2">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
        <div className="flex flex-col gap-4 lg:order-1">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
