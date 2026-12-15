import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A collapsible card (Plan §11.1: "single column of collapsible sections" on phones). Open by
 * default so nothing is hidden on a desktop or when printing.
 */
export function DetailSection({
  title,
  description,
  children,
  className,
  id,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <details
      open
      id={id}
      className={cn("group rounded-2xl border border-border bg-surface", className)}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-h3 text-text-primary" role="heading" aria-level={2}>
            {title}
          </span>
          {description && <span className="text-body text-text-secondary">{description}</span>}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-text-secondary transition-transform group-open:rotate-180 print:hidden"
        />
      </summary>
      <div className="flex flex-col gap-3 border-t border-border px-4 py-4">{children}</div>
    </details>
  );
}
