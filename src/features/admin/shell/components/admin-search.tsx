import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

export const ADMIN_SEARCH_ID = "admin-search";

/**
 * Global search: a plain GET form to the orders list, which filters by code, name or phone
 * (S10.2). Works without JavaScript; `/` focuses it on desktop.
 */
export function AdminSearch({
  id = ADMIN_SEARCH_ID,
  className,
}: {
  id?: string;
  className?: string;
}) {
  const t = useTranslations("admin.shell");
  return (
    <form action="/admin/orders" role="search" className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {t("search")}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-text-secondary"
      />
      <input
        id={id}
        name="q"
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        aria-keyshortcuts={id === ADMIN_SEARCH_ID ? "/" : undefined}
        placeholder={t("searchPlaceholder")}
        className="h-11 w-full rounded-lg border border-border bg-page pr-3 pl-10 text-body text-text-primary placeholder:text-text-secondary"
      />
    </form>
  );
}
