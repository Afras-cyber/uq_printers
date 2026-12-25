import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { roleAtLeast } from "@/features/admin/auth/rules";
import { requireStaff } from "@/features/admin/auth/session";
import { EmergencyForm, HoursForm } from "@/features/admin/settings/components/hours-form";
import { SettingsPage } from "@/features/admin/settings/components/settings-page";
import { getHoursSettings } from "@/features/admin/settings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("tabs.hours"), robots: { index: false, follow: false } };
}

// Every role sees the hours; owner and manager change them (§11.3). Each form is keyed by its
// saved values, so saving one never drops unsaved edits in another.
export default async function AdminHoursPage() {
  const staff = await requireStaff();
  const { days, emergency } = await getHoursSettings();
  const canEdit = roleAtLeast(staff.role, "manager");
  return (
    <SettingsPage staff={staff}>
      <EmergencyForm key={JSON.stringify(emergency)} initial={emergency} canEdit={canEdit} />
      <HoursForm key={JSON.stringify(days)} initial={days} canEdit={canEdit} />
    </SettingsPage>
  );
}
