"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { bottomNavItems, isNavItemActive } from "./nav-items";

/**
 * The active item comes from the URL, which routes with dynamic params (`/track/[code]`) only
 * know at request time: the prerendered shell shows the same nav with nothing active.
 */
export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavList pathname={null} />}>
      <LiveBottomNav />
    </Suspense>
  );
}

function LiveBottomNav() {
  return <BottomNavList pathname={usePathname()} />;
}

function BottomNavList({ pathname }: { pathname: string | null }) {
  const t = useTranslations();

  return (
    <nav
      aria-label={t("shell.mainNav")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {bottomNavItems.map((item) => {
          const active = pathname !== null && isNavItemActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-caption",
                  active ? "text-brand" : "text-text-secondary hover:text-text-primary",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                    active && "bg-brand-soft",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                {t(`common.nav.${item.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
