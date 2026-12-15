import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Custom type-scale utilities from globals.css (`text-h1` …). Without this,
// tailwind-merge treats them as text colours and drops them next to `text-text-primary`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "h1",
        "h2",
        "h3",
        "body-lg",
        "body",
        "small",
        "caption",
        "button",
        "overline",
        "price",
        "logo",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
