import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

// Staff-only: never indexed (the proxy also sends X-Robots-Tag and Cache-Control: no-store).
// The admin has its own installable manifest (start_url /admin), replacing the shop's.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "UP Admin", statusBarStyle: "default" },
  icons: { apple: "/admin-icons/apple-touch-icon.png" },
};

// Browser UI colour per theme: the `bg-surface` token values (light / dark).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#1C1A17" },
  ],
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-full flex-1 flex-col bg-page">{children}</div>;
}
