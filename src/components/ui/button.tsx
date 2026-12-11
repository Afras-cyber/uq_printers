import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// Also used on <Link>/<a> via className, so links and buttons share one look.
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap text-button transition-colors disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand hover:bg-accent hover:text-on-accent",
        secondary: "border border-border bg-surface text-text-primary hover:bg-surface-alt",
        whatsapp: "bg-whatsapp text-on-whatsapp hover:opacity-90",
        ghost: "text-text-primary hover:bg-surface-alt",
        danger: "bg-danger text-on-brand hover:opacity-90",
      },
      size: {
        md: "min-h-12 rounded-lg px-5 py-3",
        sm: "min-h-11 rounded-lg px-4 py-2",
        icon: "size-11 rounded-full",
      },
      block: {
        // Shrinkable so two block buttons can share a footer row.
        true: "w-full shrink",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({
  className,
  variant,
  size,
  block,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}
