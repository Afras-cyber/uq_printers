import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { roleAtLeast } from "@/features/admin/auth/rules";
import type { Staff } from "@/features/admin/auth/session";
import { SettingsNav } from "./settings-nav";

/** Shared frame of the settings screens: heading, tabs and the view-only note for staff. */
export async function SettingsPage({ staff, children }: { staff: Staff; children: ReactNode }) {
  const t = await getTranslations("admin.settings");
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <SettingsNav isOwner={staff.role === "owner"} />
      {!roleAtLeast(staff.role, "manager") && (
        <p className="text-body text-text-secondary">{t("viewOnly")}</p>
      )}
      {children}
    </main>
  );
}

export function SettingsSkeleton() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 lg:px-6"
    >
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-11 w-full max-w-md rounded-full" />
      <Skeleton className="h-56 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </main>
  );
}
