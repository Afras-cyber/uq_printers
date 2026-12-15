import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "@/features/admin/auth/components/auth-card";
import { SignInForm } from "@/features/admin/auth/components/sign-in-form";
import { TotpForm } from "@/features/admin/auth/components/totp-form";
import { safeAdminPath } from "@/features/admin/auth/rules";
import { getStaffSession } from "@/features/admin/auth/session";

type Props = { searchParams: Promise<{ next?: string; reason?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.auth");
  return { title: t("metaTitle") };
}

async function SignInStep({ searchParams }: Props) {
  const [{ next, reason }, session, t] = await Promise.all([
    searchParams,
    getStaffSession(),
    getTranslations("admin.auth"),
  ]);
  if (session.state === "ok") redirect(safeAdminPath(next));
  if (session.state === "needsEnrollment") {
    redirect(next ? `/admin/login/setup?next=${encodeURIComponent(next)}` : "/admin/login/setup");
  }
  if (session.state === "needsTotp") {
    return (
      <AuthCard title={t("totp.title")} subtitle={t("totp.subtitle")}>
        <TotpForm next={next} />
      </AuthCard>
    );
  }
  const expired = session.state === "expired" || reason === "expired";
  return (
    <AuthCard title={t("title")} subtitle={t("subtitle")}>
      {expired && (
        <p role="status" className="rounded-2xl bg-warning-soft p-4 text-body text-text-primary">
          {t("expired")}
        </p>
      )}
      <SignInForm next={next} />
    </AuthCard>
  );
}

// Per request: what to show depends on the session cookie.
export default async function AdminLoginPage({ searchParams }: Props) {
  const t = await getTranslations("admin.auth");
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <Suspense
        fallback={
          <div aria-busy="true" className="flex w-full max-w-md flex-col gap-6">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton className="mx-auto h-8 w-48" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        }
      >
        <SignInStep searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
