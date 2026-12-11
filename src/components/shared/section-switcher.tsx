"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

const sections = [
  { key: "services", href: "/services" },
  { key: "gallery", href: "/gallery" },
] as const;

/** `Services | Gallery` segmented switcher shown at the top of both sections. */
export function SectionSwitcher({ className }: { className?: string }) {
  const pathname = usePathname();
  const t = useTranslations();

  return (
    <nav
      aria-label={t("shell.sectionSwitcher")}
      className={cn("rounded-2xl border border-border bg-surface-alt p-1", className)}
    >
      <ul className="grid grid-cols-2 gap-1">
        {sections.map((section) => {
          const active = pathname === section.href || pathname.startsWith(`${section.href}/`);
          return (
            <li key={section.key}>
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-center rounded-xl text-body-lg transition-colors",
                  active
                    ? "border border-border bg-surface font-medium text-text-primary"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                {t(`common.nav.${section.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
