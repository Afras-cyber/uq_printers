import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Soft tip under the page title (photocopy turnaround, how reload works). */
export function InfoBanner({
  icon,
  children,
  className,
}: {
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-3 rounded-2xl bg-surface-alt px-4 py-3 text-body text-text-primary",
        className,
      )}
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-accent [&_svg]:size-5">
        {icon}
      </span>
      <span>{children}</span>
    </p>
  );
}
