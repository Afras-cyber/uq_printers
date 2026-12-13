import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContentPage } from "@/features/content/components/content-page";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("content.delivery");
  return pageMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: "/delivery",
  });
}

export default function Page() {
  return <ContentPage page="delivery" />;
}
