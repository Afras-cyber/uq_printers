import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { roleAtLeast } from "@/features/admin/auth/rules";
import { requireStaff } from "@/features/admin/auth/session";
import { ClosuresManager } from "@/features/admin/settings/components/closures-manager";
import { SettingsPage } from "@/features/admin/settings/components/settings-page";
import { listUpcomingClosures } from "@/features/admin/settings/queries";
import { shopDateKey } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("tabs.closures"), robots: { index: false, follow: false } };
}

// Every role sees the closures; owner and manager change them (§11.3).
export default async function AdminClosuresPage() {
  const staff = await requireStaff();
  const closures = await listUpcomingClosures();
  return (
    <SettingsPage staff={staff}>
      <ClosuresManager
        closures={closures}
        today={shopDateKey()}
        canEdit={roleAtLeast(staff.role, "manager")}
      />
    </SettingsPage>
  );
}
