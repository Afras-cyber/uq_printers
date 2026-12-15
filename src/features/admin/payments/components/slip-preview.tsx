"use client";

import { FileText, ZoomIn, ZoomOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

type Props = { url: string; mime: string; code: string };

/**
 * A slip thumbnail that opens full screen with a zoom toggle (fit ↔ 2×, scroll to pan).
 * PDFs open in a new tab instead. Signed URLs expire after 10 minutes; a reload renews them.
 */
export function SlipPreview({ url, mime, code }: Props) {
  const t = useTranslations("admin.payments");
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  if (!mime.startsWith("image/")) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: "secondary", size: "sm", className: "self-start" })}
      >
        <FileText aria-hidden="true" />
        {t("openPdf")}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setZoomed(false);
          setOpen(true);
        }}
        className="group relative block h-48 w-full overflow-hidden rounded-lg border border-border bg-surface-alt"
        aria-label={t("zoomOpen", { code })}
      >
        {/* Signed, short-lived storage URL: next/image would cache it past its expiry. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="size-full object-contain" />
        <span className="absolute right-2 bottom-2 inline-flex size-11 items-center justify-center rounded-full bg-surface text-text-primary shadow-elevated">
          <ZoomIn aria-hidden="true" className="size-5" />
        </span>
      </button>
      <Sheet
        side="full"
        open={open}
        onOpenChange={setOpen}
        title={t("zoomTitle", { code })}
        footer={
          <Button variant="secondary" block onClick={() => setZoomed((z) => !z)}>
            {zoomed ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />}
            {zoomed ? t("zoomFit") : t("zoomIn")}
          </Button>
        }
      >
        <div
          className={cn(
            "flex min-h-0 flex-1 overflow-auto rounded-lg bg-surface-alt",
            !zoomed && "items-center justify-center",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={t("slipAlt", { code })}
            className={cn(
              "max-w-none",
              zoomed ? "w-[200%] md:w-[150%]" : "max-h-[70vh] w-full object-contain",
            )}
          />
        </div>
      </Sheet>
    </>
  );
}
