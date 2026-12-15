import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { SHOP_TIME_ZONE } from "@/lib/dates";
import { siteUrl } from "@/lib/seo";
import enMessages from "@/messages/en.json";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Unique Printers",
  openGraph: { siteName: "Unique Printers", locale: "en_LK", type: "website" },
  title: {
    default: "Unique Printers | Avissawella",
    template: "%s | Unique Printers",
  },
  description:
    "Online printing quotes, invitations, certificates, books, past papers, stationery & mobile reload in Avissawella, Sri Lanka.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-page text-text-primary flex flex-col">
        <NextIntlClientProvider locale="en" messages={enMessages} timeZone={SHOP_TIME_ZONE}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
