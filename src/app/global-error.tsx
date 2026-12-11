"use client";

import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "next-themes";
import { RouteError, type RouteErrorProps } from "@/components/shared/route-error";
import enMessages from "@/messages/en.json";
import "./globals.css";

// Replaces the root layout when it fails, so it brings its own document, styles,
// messages and theme (no metadata export in error boundaries: use <title>).
export default function GlobalError(props: RouteErrorProps) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-full bg-page text-text-primary flex flex-col">
        <title>{enMessages.pages.error.title}</title>
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <RouteError {...props} />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
