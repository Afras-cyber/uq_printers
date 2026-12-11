"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Sticky action row (e.g. "Apply" / "Clear"). */
  footer?: ReactNode;
};

type ModalCoreProps = ModalProps & { className: string };

// Shared core for Dialog and Sheet. The native modal <dialog> gives focus trapping,
// Esc to close, an inert background and focus return without a JS dependency.
export function ModalCore({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: ModalCoreProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const t = useTranslations("common.actions");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={() => onOpenChange(false)}
      // Content fills the dialog, so a click whose target is the dialog itself hit the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={cn(
        "max-h-none max-w-none flex-col border border-border bg-surface p-0 text-text-primary shadow-elevated open:flex backdrop:bg-overlay",
        "transition-[opacity,translate,display,overlay] transition-discrete duration-200 starting:opacity-0 motion-reduce:transition-none",
        className,
      )}
    >
      {open && (
        <>
          <div className="flex items-start gap-3 border-b border-border px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
              <h2 id={titleId} className="text-h3">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="text-body text-text-secondary">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => onOpenChange(false)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-alt hover:text-text-primary"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          {children && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
              {children}
            </div>
          )}
          {footer && (
            <div className="flex gap-3 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {footer}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
