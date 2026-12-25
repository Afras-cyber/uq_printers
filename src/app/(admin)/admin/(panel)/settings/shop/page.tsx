import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/features/admin/auth/session";
import { SettingsPage } from "@/features/admin/settings/components/settings-page";
import { BankForm, ShopInfoForm } from "@/features/admin/settings/components/shop-forms";
import { getShopSettings } from "@/features/admin/settings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("tabs.shop"), robots: { index: false, follow: false } };
}

// Owner only (§11.3): other roles get the admin 404.
export default async function AdminShopSettingsPage() {
  const staff = await requireStaff("owner");
  const { info, bank } = await getShopSettings();
  return (
    <SettingsPage staff={staff}>
      <ShopInfoForm key={`info-${JSON.stringify(info)}`} initial={info} />
      <BankForm key={`bank-${JSON.stringify(bank)}`} initial={bank} />
    </SettingsPage>
  );
}
