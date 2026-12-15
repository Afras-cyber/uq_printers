"use client";

import { ModalCore, type ModalProps } from "./modal";

const sides = {
  // Mobile filter sheets (Figma "Gallery – Filters sheet").
  bottom:
    "mx-0 mt-auto mb-0 max-h-[90dvh] w-full rounded-t-3xl border-b-0 starting:translate-y-full",
  // Full-screen phone menus (admin "More" sheet, Plan §11.1).
  full: "m-0 h-dvh max-h-dvh w-full rounded-none border-0 starting:translate-y-full",
  // Desktop side panels (admin details, filters at md+).
  right:
    "my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-sm rounded-l-3xl border-r-0 starting:translate-x-full",
} as const;

type SheetProps = ModalProps & { side?: keyof typeof sides };

export function Sheet({ side = "bottom", ...props }: SheetProps) {
  return <ModalCore {...props} className={sides[side]} />;
}
