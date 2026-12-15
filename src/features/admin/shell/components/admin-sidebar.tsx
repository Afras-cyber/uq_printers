"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import type { StaffRole } from "@/features/admin/auth/rules";
import { cn } from "@/lib/cn";
import { adminNavGroups, isAdminNavActive, navItemsFor } from "../nav";
import { NavLink } from "./nav-link";

const STORAGE_KEY = "up-admin-sidebar";
const CHANGE_EVENT = "up-admin-sidebar-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const readCollapsed = () => window.localStorage.getItem(STORAGE_KEY) === "collapsed";

function setCollapsed(collapsed: boolean) {
  window.localStorage.setItem(STORAGE_KEY, collapsed ? "collapsed" : "expanded");
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Desktop navigation (Plan §11.1): a fixed left sidebar with every module the role may use.
 * Icons only at tablet width (768–1023 px) and whenever the user collapses it; the choice is
 * remembered on this device.
 */
export function AdminSidebar({ role }: { role: StaffRole }) {
  const t = useTranslations("admin.shell");
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const items = navItemsFor(role);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface md:flex",
        "w-[76px]",
        !collapsed && "lg:w-64",
      )}
    >
      <nav aria-label={t("sidebarNav")} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-col gap-5 px-3 py-4">
          {adminNavGroups.map((group) => {
            const groupItems = items.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            return (
              <div key={group} className="flex flex-col gap-1">
                <p
                  className={cn(
                    "sr-only px-3 pb-1 text-overline text-text-secondary uppercase",
                    !collapsed && "lg:not-sr-only",
                  )}
                >
                  {t(`groups.${group}`)}
                </p>
                <ul className="flex flex-col gap-1">
                  {groupItems.map((item) => (
                    <li key={item.key}>
                      <NavLink
                        item={item}
                        compact={collapsed ? "always" : "belowLg"}
                        active={isAdminNavActive(item, pathname)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </nav>
      <div className="hidden border-t border-border p-3 lg:block">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-pressed={collapsed}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-body text-text-secondary transition-colors hover:bg-surface-alt hover:text-text-primary",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <PanelLeftClose aria-hidden="true" className="size-5 shrink-0" />
          )}
          <span className={cn(collapsed && "sr-only")}>
            {collapsed ? t("expand") : t("collapse")}
          </span>
        </button>
      </div>
    </aside>
  );
}
