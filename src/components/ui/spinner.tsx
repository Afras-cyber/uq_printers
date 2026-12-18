import { cn } from "@/lib/cn";

// Decorative spinner; give the surrounding region a status role or a visible/hidden label.
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-8 animate-spin rounded-full border-4 border-border border-t-brand motion-reduce:animate-[spin_1.5s_linear_infinite]",
        className,
      )}
    />
  );
}
