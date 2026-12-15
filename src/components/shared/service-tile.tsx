import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type ServiceTileProps = {
  href: string;
  /** Decorative lucide icon. */
  icon: ReactNode;
  title: string;
  subtitle: string;
  className?: string;
};

export function ServiceTile({ href, icon, title, subtitle, className }: ServiceTileProps) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 text-text-primary transition-colors hover:border-brand",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-accent [&_svg]:size-6"
      >
        {icon}
      </span>
      <span className="text-h3">{title}</span>
      <span className="text-small text-text-secondary">{subtitle}</span>
    </Link>
  );
}
