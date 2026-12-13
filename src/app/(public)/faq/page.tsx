import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FaqList } from "@/features/content/components/faq-list";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("content.faq");
  return pageMetadata({ title: t("metaTitle"), description: t("metaDescription"), path: "/faq" });
}

export default async function FaqPage() {
  const t = await getTranslations("content.faq");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("intro")}</p>
      </header>
      <FaqList />
    </main>
  );
}
