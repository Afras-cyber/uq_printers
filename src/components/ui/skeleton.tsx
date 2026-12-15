import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// Decorative placeholder; pair a loading region with `aria-busy` or a visually hidden label.
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-lg bg-surface-alt motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
