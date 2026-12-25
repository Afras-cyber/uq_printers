"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

const TABS = ["hours", "closures", "delivery", "shop"] as const;

/** Links between the settings screens; "Shop and bank" is for the owner (§11.3). */
export function SettingsNav({ isOwner }: { isOwner: boolean }) {
  const t = useTranslations("admin.settings");
  const pathname = usePathname();
  return (
    <nav aria-label={t("navLabel")}>
      <ul className="flex flex-wrap gap-2">
        {TABS.filter((tab) => tab !== "shop" || isOwner).map((tab) => {
          const href = `/admin/settings/${tab}`;
          const active = pathname === href;
          return (
            <li key={tab}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-button",
                  active
                    ? "border-transparent bg-brand text-on-brand"
                    : "border-border bg-surface text-text-primary hover:bg-surface-alt",
                )}
              >
                {t(`tabs.${tab}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
