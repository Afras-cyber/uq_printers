import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/features/admin/auth/components/auth-card";
import { SetPasswordForm } from "@/features/admin/auth/components/set-password-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.auth.invite");
  return { title: t("title"), referrer: "no-referrer" };
}

// Opened from the one-time link an owner makes on /admin/staff (invite or forgotten password).
export default async function AdminInvitePage() {
  const t = await getTranslations("admin.auth.invite");
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <AuthCard title={t("title")} subtitle={t("subtitle")}>
        <SetPasswordForm />
      </AuthCard>
    </main>
  );
}
