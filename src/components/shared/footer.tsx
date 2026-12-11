import { cacheLife } from "next/cache";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

const links = [
  "offers",
  "contact",
  "faq",
  "about",
  "privacy",
  "terms",
  "refunds",
  "delivery",
] as const;

// Cached so reading the clock does not block prerendering (cacheComponents).
async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

/** `children` renders inside the footer landmark (e.g. the fixed WhatsApp FAB). */
export async function Footer({ children }: { children?: ReactNode }) {
  const t = await getTranslations("shell.footer");
  const year = await currentYear();

  return (
    <footer className="border-t border-border bg-page">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-4 px-4 py-6 md:flex-row md:justify-between">
        <nav aria-label={t("links")}>
          <ul className="flex flex-wrap justify-center gap-x-1 gap-y-1">
            {links.map((key) => (
              <li key={key}>
                <Link
                  href={`/${key}`}
                  className="inline-flex min-h-11 items-center rounded-lg px-2 text-body text-text-secondary hover:text-text-primary"
                >
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-small text-text-secondary">{t("copyright", { year })}</p>
      </div>
      {children}
    </footer>
  );
}
