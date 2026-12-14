import type { Metadata } from "next";
import type { ReactNode } from "react";

// Staff-only: never indexed (the proxy also sends X-Robots-Tag and Cache-Control: no-store).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-full flex-1 flex-col bg-page">{children}</div>;
}
