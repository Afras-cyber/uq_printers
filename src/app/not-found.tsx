import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/shared/error-state";
import { PublicShell } from "@/components/shared/public-shell";
import { buttonVariants } from "@/components/ui/button";

// Next.js adds `noindex` and the 404 status (before streaming starts).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages.notFound");
  return { title: t("metaTitle") };
}

// Root 404: unmatched URLs and notFound() render here, outside the (public) layout,
// so it brings its own customer shell. The admin area gets its own not-found in P9.
export default function NotFound() {
  const t = useTranslations("pages.notFound");

  return (
    <PublicShell>
      <ErrorState icon={<SearchX />} title={t("title")} description={t("description")}>
        <Link href="/" className={buttonVariants()}>
          {t("home")}
        </Link>
        <Link href="/services" className={buttonVariants({ variant: "secondary" })}>
          {t("services")}
        </Link>
        <Link href="/shop" className={buttonVariants({ variant: "secondary" })}>
          {t("shop")}
        </Link>
      </ErrorState>
    </PublicShell>
  );
}
