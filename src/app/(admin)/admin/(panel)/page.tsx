import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/features/admin/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.panel");
  return { title: t("metaTitle") };
}

// Placeholder until S9.2 builds the dashboard; it already shows the per-page gate pattern.
export default async function AdminDashboardPage() {
  await requireStaff();
  const t = await getTranslations("admin.panel");
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <p className="text-body-lg text-text-secondary">{t("pending")}</p>
    </main>
  );
}
