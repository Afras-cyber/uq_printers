"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import type { AdminNavItem } from "../nav";

/**
 * When the link shows its icon only (label kept for screen readers and as a tooltip):
 * `always` (collapsed sidebar), `belowLg` (sidebar at tablet width) or `never`.
 */
export type NavLinkCompact = "always" | "belowLg" | "never";

type NavLinkProps = {
  item: AdminNavItem;
  active: boolean;
  compact?: NavLinkCompact;
  onNavigate?: () => void;
};

/** One admin section link, shared by the sidebar and the mobile "More" sheet. */
export function NavLink({ item, active, compact = "never", onNavigate }: NavLinkProps) {
  const t = useTranslations("admin.shell.nav");
  const Icon = item.icon;
  const label = t(item.key);

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={compact === "never" ? undefined : label}
      onClick={onNavigate}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-body font-medium transition-colors",
        active
          ? "bg-brand-soft text-accent"
          : "text-text-secondary hover:bg-surface-alt hover:text-text-primary",
        compact === "always" && "justify-center px-0",
        compact === "belowLg" && "justify-center px-0 lg:justify-start lg:px-3",
      )}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span
        className={cn(
          "truncate",
          compact === "always" && "sr-only",
          compact === "belowLg" && "sr-only lg:not-sr-only",
        )}
      >
        {label}
      </span>
    </Link>
  );
}
