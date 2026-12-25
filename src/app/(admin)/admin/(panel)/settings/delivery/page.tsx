import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { roleAtLeast } from "@/features/admin/auth/rules";
import { requireStaff } from "@/features/admin/auth/session";
import { AreasManager } from "@/features/admin/settings/components/areas-manager";
import {
  CodFeeForm,
  CourierHintForm,
  FreeDeliveryForm,
} from "@/features/admin/settings/components/delivery-forms";
import { SettingsPage } from "@/features/admin/settings/components/settings-page";
import { getDeliverySettings } from "@/features/admin/settings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("tabs.delivery"), robots: { index: false, follow: false } };
}

// Every role sees the fees; owner and manager change them (§11.3a).
export default async function AdminDeliveryPage() {
  const staff = await requireStaff();
  const { areas, codFee, freeDelivery, courierHint } = await getDeliverySettings();
  const canEdit = roleAtLeast(staff.role, "manager");
  return (
    <SettingsPage staff={staff}>
      <AreasManager areas={areas} canEdit={canEdit} />
      <CodFeeForm key={JSON.stringify(codFee)} initial={codFee} canEdit={canEdit} />
      <FreeDeliveryForm
        key={`free-${JSON.stringify(freeDelivery)}`}
        initial={freeDelivery}
        canEdit={canEdit}
      />
      <CourierHintForm key={`hint-${courierHint.hint}`} initial={courierHint} canEdit={canEdit} />
    </SettingsPage>
  );
}
