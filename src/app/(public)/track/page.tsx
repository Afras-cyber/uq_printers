import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TrackForm } from "@/features/tracking/components/track-form";
import { TrackHeader } from "@/features/tracking/components/track-header";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("tracking");
  return {
    ...pageMetadata({ title: t("metaTitle"), description: t("metaDescription"), path: "/track" }),
    robots: { index: false, follow: true },
  };
}

// Static shell: the form is a client island; the phone never goes into the URL.
export default async function TrackPage() {
  const t = await getTranslations("tracking");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 md:py-10">
      <TrackHeader subtitle={t("subtitle")} />
      <TrackForm />
    </main>
  );
}
