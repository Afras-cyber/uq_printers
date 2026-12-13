import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type PageSectionProps = {
  id: string;
  title: ReactNode;
  /** Optional decorative icon before the title (e.g. the Trending flame). */
  icon?: ReactNode;
  link?: { href: string; text: string; label: string };
  className?: string;
  children: ReactNode;
};

/** Page section: H2 with an optional "View all" link, labelled by its heading. */
export function PageSection({ id, title, icon, link, className, children }: PageSectionProps) {
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2 text-h2 text-text-primary">
          {icon && (
            <span aria-hidden="true" className="text-brand [&_svg]:size-6">
              {icon}
            </span>
          )}
          {title}
        </h2>
        {link && (
          <Link
            href={link.href}
            aria-label={link.label}
            className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2 text-body font-medium text-brand hover:text-accent"
          >
            {link.text}
            <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
