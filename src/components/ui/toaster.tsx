"use client";

import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";

// Sonner reads these variables; mapping them to our tokens covers light and dark.
const tokenStyle = {
  "--normal-bg": "var(--bg-surface)",
  "--normal-border": "var(--border)",
  "--normal-text": "var(--text-primary)",
  "--success-bg": "var(--success-soft)",
  "--success-border": "var(--success)",
  "--success-text": "var(--success)",
  "--error-bg": "var(--danger-soft)",
  "--error-border": "var(--danger)",
  "--error-text": "var(--danger)",
  "--warning-bg": "var(--warning-soft)",
  "--warning-border": "var(--warning)",
  "--warning-text": "var(--warning)",
  "--info-bg": "var(--brand-soft)",
  "--info-border": "var(--brand)",
  "--info-text": "var(--accent)",
  "--border-radius": "12px",
} as CSSProperties;

export function Toaster() {
  const t = useTranslations("common.actions");

  return (
    <Sonner
      position="top-center"
      richColors
      closeButton
      containerAriaLabel={t("notifications")}
      style={tokenStyle}
      toastOptions={{
        closeButtonAriaLabel: t("close"),
        classNames: { toast: "font-sans shadow-elevated" },
      }}
    />
  );
}
