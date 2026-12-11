import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CartButton } from "./cart-button";
import { DesktopNav } from "./desktop-nav";
import { ThemeToggle } from "./theme-toggle";

type TopBarProps = {
  /** Usually <ShopStatusPill />, streamed in by the page (it depends on live shop hours). */
  status?: ReactNode;
  cartCount?: number;
};

export function TopBar({ status, cartCount }: TopBarProps) {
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
          <CartButton count={cartCount} />
        </div>
      </div>
    </header>
  );
}
