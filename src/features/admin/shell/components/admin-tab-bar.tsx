"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Sheet } from "@/components/ui/sheet";
import type { StaffRole } from "@/features/admin/auth/rules";
import { cn } from "@/lib/cn";
import { adminNavGroups, isAdminNavActive, navItemsFor } from "../nav";
import { NavLink } from "./nav-link";

const tabClass =
  "flex min-h-14 w-full flex-col items-center justify-center gap-1 py-2 text-caption transition-colors";

function TabIcon({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-8 w-14 items-center justify-center rounded-full transition-colors [&_svg]:size-5",
        active && "bg-brand-soft",
      )}
    >
      {children}
    </span>
  );
}

type AdminTabBarProps = {
  role: StaffRole;
  /** Search form for the sheet (phones have no top-bar search). */
  search: ReactNode;
  /** Account details, theme and sign out. */
  account: ReactNode;
};

/**
 * Phone navigation (Plan §11.1, below 768 px): Dashboard, Orders, Quotes and a "More" tab that
 * opens a full-screen sheet with every other module the role may use.
 */
export function AdminTabBar({ role, search, account }: AdminTabBarProps) {
  const t = useTranslations("admin.shell");
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const items = navItemsFor(role);
  const tabs = items.filter((item) => item.tab);
  const rest = items.filter((item) => !item.tab);
  const moreActive = rest.some((item) => isAdminNavActive(item, pathname));

  return (
    <>
      <nav
        aria-label={t("tabsNav")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map((item) => {
            const active = isAdminNavActive(item, pathname);
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    tabClass,
                    active ? "text-accent" : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  <TabIcon active={active}>
                    <Icon />
                  </TabIcon>
                  {t(`nav.${item.key}`)}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(true)}
              className={cn(
                tabClass,
                moreActive ? "text-accent" : "text-text-secondary hover:text-text-primary",
              )}
            >
              <TabIcon active={moreActive}>
                <Ellipsis />
              </TabIcon>
              {t("more")}
            </button>
          </li>
        </ul>
      </nav>
      <Sheet side="full" open={moreOpen} onOpenChange={setMoreOpen} title={t("moreTitle")}>
        <div className="flex flex-col gap-6">
          {search}
          {adminNavGroups.map((group) => {
            const groupItems = items.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            return (
              <section key={group} className="flex flex-col gap-1">
                <h3 className="px-3 pb-1 text-overline text-text-secondary uppercase">
                  {t(`groups.${group}`)}
                </h3>
                <ul className="flex flex-col gap-1">
                  {groupItems.map((item) => (
                    <li key={item.key}>
                      <NavLink
                        item={item}
                        active={isAdminNavActive(item, pathname)}
                        onNavigate={() => setMoreOpen(false)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <section className="border-t border-border pt-4">{account}</section>
        </div>
      </Sheet>
    </>
  );
}
