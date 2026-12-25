import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "@/features/admin/auth/components/auth-card";
import { TotpSetup } from "@/features/admin/auth/components/totp-setup";
import { safeAdminPath } from "@/features/admin/auth/rules";
import { canEnrollTotp, getStaffSession } from "@/features/admin/auth/session";

type Props = { searchParams: Promise<{ next?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.auth.setup");
  return { title: t("metaTitle") };
}

async function SetupStep({ searchParams }: Props) {
  const [{ next }, session, t] = await Promise.all([
    searchParams,
    getStaffSession(),
    getTranslations("admin.auth.setup"),
  ]);
  const signedIn = session.state === "ok";
  if (!canEnrollTotp(session)) redirect(signedIn ? safeAdminPath(next) : "/admin/login");
  return (
    <AuthCard title={t("title")} subtitle={t(signedIn ? "subtitleOptional" : "subtitle")}>
      <TotpSetup next={next} />
    </AuthCard>
  );
}

// Owners without 2FA land here after the password step (Plan §7: TOTP required for owner);
// managers and staff can open it from the account menu.
export default async function AdminTotpSetupPage({ searchParams }: Props) {
  const t = await getTranslations("admin.auth");
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <Suspense
        fallback={
          <div aria-busy="true" className="flex w-full max-w-md flex-col gap-6">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        }
      >
        <SetupStep searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
