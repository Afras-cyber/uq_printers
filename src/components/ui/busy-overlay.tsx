"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Spinner } from "./spinner";

/**
 * Full-screen blocking overlay shown while a mutation runs. It covers the page so nothing
 * can be clicked, and marks every other top-level body element `inert` so keyboard focus
 * cannot reach the controls underneath either.
 */
export function BusyOverlay({ open, message }: { open: boolean; message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const overlay = ref.current;
    const frozen: HTMLElement[] = [];
    for (const element of Array.from(document.body.children)) {
      if (element === overlay || !(element instanceof HTMLElement) || element.inert) continue;
      element.inert = true;
      frozen.push(element);
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.body.setAttribute("aria-busy", "true");
    return () => {
      for (const element of frozen) element.inert = false;
      document.body.removeAttribute("aria-busy");
    };
  }, [open]);

  // Only ever opened by a client-side action, so it never renders during SSR.
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-100 flex cursor-wait items-center justify-center bg-black/40 p-4"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-4 text-body text-text-primary shadow-lg">
        <Spinner />
        <span>{message}</span>
      </div>
    </div>,
    document.body,
  );
}
