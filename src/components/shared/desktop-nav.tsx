"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { desktopNavItems, isNavItemActive } from "./nav-items";

export function DesktopNav() {
  const pathname = usePathname();
  const t = useTranslations();

  return (
    <nav aria-label={t("shell.mainNav")} className="hidden md:block">
      <ul className="flex items-center gap-1">
        {desktopNavItems.map((item) => {
          const active = isNavItemActive(item, pathname);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full px-4 text-body-lg font-medium transition-colors",
                  active
                    ? "bg-brand-soft text-accent"
                    : "text-text-secondary hover:bg-surface-alt hover:text-text-primary",
                )}
              >
                {t(`common.nav.${item.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
