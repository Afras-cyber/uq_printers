import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import type { Staff } from "@/features/admin/auth/session";
import { AccountMenu } from "./account-menu";
import { AccountPanel } from "./account-panel";
import { AdminSearch } from "./admin-search";
import { AdminSidebar } from "./admin-sidebar";
import { AdminTabBar } from "./admin-tab-bar";
import { KeyboardShortcuts } from "./keyboard-shortcuts";
import { AdminRealtime } from "@/features/admin/realtime/admin-realtime";
import { OfflineBanner } from "./offline-banner";

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Responsive admin shell (Plan §11.1): bottom tabs + full-screen More sheet below 768 px;
 * left sidebar (icons at tablet width, collapsible on desktop) and a top bar with search and
 * the account menu from 768 px.
 */
export async function AdminShell({ staff, children }: { staff: Staff; children: ReactNode }) {
  const t = await getTranslations("admin.shell");
  const account = <AccountPanel staff={staff} />;

  return (
    <div className="flex min-h-dvh w-full flex-1">
      <KeyboardShortcuts />
      <div className="contents print:hidden">
        <AdminSidebar role={staff.role} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface print:hidden">
          <div className="flex h-16 items-center gap-3 px-4 lg:px-6">
            <Link
              href="/admin"
              className="mr-auto flex shrink-0 items-center gap-2 rounded-lg text-logo md:mr-0"
            >
              {/* The visible text is the name ("Unique Printers Admin"); it leads to the dashboard. */}
              <span>
                <span className="text-text-primary">Unique </span>
                <span className="text-brand">Printers</span>
              </span>{" "}
              <span className="rounded-full bg-surface-alt px-2 py-0.5 text-caption text-text-secondary">
                {t("badge")}
              </span>
            </Link>
            <div className="hidden flex-1 justify-center md:flex">
              <AdminSearch className="w-full max-w-md" />
            </div>
            <span className="hidden text-small text-text-secondary xl:inline">
              {t("searchHint")}
            </span>
            {/* Phones: theme here, the rest of the account panel is in the More sheet. */}
            <div className="md:hidden">
              <ThemeToggle />
            </div>
            <div className="hidden md:block">
              <AccountMenu initials={initialsOf(staff.name)}>{account}</AccountMenu>
            </div>
          </div>
          <OfflineBanner />
          <AdminRealtime />
        </header>
        {/* Bottom padding keeps content clear of the fixed phone tab bar. */}
        <div
          id="admin-content"
          className="flex flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0"
        >
          {children}
        </div>
      </div>
      <div className="contents print:hidden">
        <AdminTabBar
          role={staff.role}
          search={<AdminSearch id="admin-search-sheet" />}
          account={account}
        />
      </div>
    </div>
  );
}
