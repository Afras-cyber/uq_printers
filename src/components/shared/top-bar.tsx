import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DesktopNav } from "./desktop-nav";
import { ThemeToggle } from "./theme-toggle";

type TopBarProps = {
  /** Usually <ShopStatusPill />, streamed in by the page (it depends on live shop hours). */
  status?: ReactNode;
  /** Cart link with its badge: the live cart in the shell, a static <CartButton /> in /ui. */
  cart: ReactNode;
};

export function TopBar({ status, cart }: TopBarProps) {
  const t = useTranslations();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-3 px-4">
        <Link
          href="/"
          aria-label={t("shell.homeLink")}
          className="mr-auto shrink-0 rounded-lg text-logo md:mr-0"
        >
          <span className="text-text-primary">Unique </span>
          <span className="text-brand">Printers</span>
        </Link>
        <div className="hidden flex-1 justify-center md:flex">
          <DesktopNav />
        </div>
        <div className="flex items-center gap-2">
          {status}
          <ThemeToggle />
          {cart}
        </div>
      </div>
    </header>
  );
}
