"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { saveBankDetails, saveShopInfo } from "../actions";
import { bankSchema, shopInfoSchema, type BankValues, type ShopInfoValues } from "../schemas";
import { SettingsForm, TextField } from "./settings-fields";
import { useSettingsForm } from "./use-settings-form";

type InputProps = Pick<ComponentProps<typeof TextField>, "type" | "inputMode" | "maxLength">;

const INFO_FIELDS: [keyof ShopInfoValues, InputProps][] = [
  ["name", { maxLength: 80 }],
  ["phone", { type: "tel", maxLength: 20 }],
  ["whatsapp", { type: "tel", maxLength: 20 }],
  ["email", { type: "email", maxLength: 254 }],
  ["address", { maxLength: 200 }],
  ["reloadMin", { inputMode: "numeric" }],
  ["reloadMax", { inputMode: "numeric" }],
  ["quoteValidDays", { inputMode: "numeric" }],
  ["unpaidExpiryDays", { inputMode: "numeric" }],
  ["retentionYears", { inputMode: "numeric" }],
];

export function ShopInfoForm({ initial }: { initial: ShopInfoValues }) {
  const t = useTranslations("admin.settings.shop");
  const form = useSettingsForm({
    schema: shopInfoSchema,
    initial,
    action: saveShopInfo,
    success: t("saved"),
  });
  return (
    <SettingsForm
      title={t("title")}
      description={t("description")}
      canEdit
      pending={form.pending}
      onSubmit={form.submit}
      saveLabel={t("save")}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {INFO_FIELDS.map(([name, input]) => (
          <TextField
            key={name}
            {...input}
            label={t(`fields.${name}`)}
            hint={t.has(`hints.${name}`) ? t(`hints.${name}` as "hints.phone") : undefined}
            value={form.values[name]}
            error={form.error(name)}
            onValue={(value) => form.set(name, value)}
          />
        ))}
      </div>
    </SettingsForm>
  );
}

const BANK_FIELDS: [keyof BankValues, InputProps][] = [
  ["bankName", { maxLength: 80 }],
  ["branch", { maxLength: 80 }],
  ["accountName", { maxLength: 120 }],
  ["accountNumber", { inputMode: "numeric", maxLength: 30 }],
];

/** Customers pay into this account, so a change is confirmed first. */
export function BankForm({ initial }: { initial: BankValues }) {
  const t = useTranslations("admin.settings.bank");
  const form = useSettingsForm({
    schema: bankSchema,
    initial,
    action: saveBankDetails,
    success: t("saved"),
    confirm: t("confirm"),
  });
  return (
    <SettingsForm
      title={t("title")}
      description={t("description")}
      canEdit
      pending={form.pending}
      onSubmit={form.submit}
      saveLabel={t("save")}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {BANK_FIELDS.map(([name, input]) => (
          <TextField
            key={name}
            {...input}
            label={t(`fields.${name}`)}
            value={form.values[name]}
            error={form.error(name)}
            onValue={(value) => form.set(name, value)}
          />
        ))}
      </div>
    </SettingsForm>
  );
}
