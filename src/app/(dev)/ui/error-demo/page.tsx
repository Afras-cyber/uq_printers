import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ErrorTrigger } from "./error-trigger";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dev.errorDemo");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

// Dev-only page for checking the route error boundary (Playwright `e2e/errors.spec.ts`).
export default function ErrorDemoPage() {
  const t = useTranslations("dev.errorDemo");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <h1 className="text-h1">{t("title")}</h1>
      <p className="text-body text-text-secondary">{t("description")}</p>
      <ErrorTrigger />
    </main>
  );
}
