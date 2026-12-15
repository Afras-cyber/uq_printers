import { cn } from "@/lib/cn";

/** Paper/ink colour dot from the --swatch-* variables (neutral when the slug is unknown). */
export function ColourSwatch({ colour, className }: { colour: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block rounded-full border border-border", className)}
      style={{ backgroundColor: `var(--swatch-${colour}, var(--bg-surface-alt))` }}
    />
  );
}
