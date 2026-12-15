import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/** Generic route-level loading state: heading, intro line and a card grid. */
export function PageSkeleton() {
  const t = useTranslations("pages");

  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 py-6"
    >
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-2/3 max-w-sm" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
      <Skeleton className="h-20 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    </main>
  );
}
