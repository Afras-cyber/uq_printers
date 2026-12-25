"use client";

import { useTranslations } from "next-intl";
import { saveCodFee, saveCourierHint, saveFreeDelivery } from "../actions";
import {
  codFeeSchema,
  courierHintSchema,
  freeDeliverySchema,
  type CodFeeValues,
  type CourierHintValues,
  type FreeDeliveryValues,
} from "../schemas";
import { CheckField, SettingsForm, TextField } from "./settings-fields";
import { useSettingsForm } from "./use-settings-form";

type Props<Values> = { initial: Values; canEdit: boolean };

/** COD handling charge (§8.4a): local delivery orders paid in cash. */
export function CodFeeForm({ initial, canEdit }: Props<CodFeeValues>) {
  const t = useTranslations("admin.settings.codFee");
  const form = useSettingsForm({
    schema: codFeeSchema,
    initial,
    action: saveCodFee,
    success: t("saved"),
  });
  const { values, set, error } = form;
  return (
    <SettingsForm
      title={t("title")}
      description={t("description")}
      canEdit={canEdit}
      pending={form.pending}
      onSubmit={form.submit}
      saveLabel={t("save")}
    >
      <CheckField
        label={t("enabled")}
        checked={values.enabled}
        onChecked={(v) => set("enabled", v)}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          inputMode="decimal"
          label={t("amount")}
          value={values.amount}
          error={error("amount")}
          onValue={(v) => set("amount", v)}
        />
        <TextField
          inputMode="decimal"
          label={t("waiveAbove")}
          hint={t("waiveAboveHint")}
          value={values.waiveAbove}
          error={error("waiveAbove")}
          onValue={(v) => set("waiveAbove", v)}
        />
      </div>
      <CheckField
        label={t("waivedWithFreeDelivery")}
        checked={values.waivedWithFreeDelivery}
        onChecked={(v) => set("waivedWithFreeDelivery", v)}
      />
    </SettingsForm>
  );
}

/** Shop-wide free delivery switch (§8.4a); free-delivery offers are separate. */
export function FreeDeliveryForm({ initial, canEdit }: Props<FreeDeliveryValues>) {
  const t = useTranslations("admin.settings.freeDelivery");
  const form = useSettingsForm({
    schema: freeDeliverySchema,
    initial,
    action: saveFreeDelivery,
    success: t("saved"),
  });
  const { values, set, error } = form;
  return (
    <SettingsForm
      title={t("title")}
      description={t("description")}
      canEdit={canEdit}
      pending={form.pending}
      onSubmit={form.submit}
      saveLabel={t("save")}
    >
      <CheckField
        label={t("enabled")}
        checked={values.enabled}
        onChecked={(v) => set("enabled", v)}
      />
      <div role="group" aria-label={t("covers")} className="flex flex-col">
        <span className="text-body-lg font-medium text-text-primary">{t("covers")}</span>
        <CheckField
          label={t("localDelivery")}
          checked={values.localDelivery}
          onChecked={(v) => set("localDelivery", v)}
        />
        <CheckField
          label={t("courier")}
          checked={values.courier}
          onChecked={(v) => set("courier", v)}
        />
        {error("localDelivery") && (
          <p role="alert" className="text-body font-medium text-danger">
            {error("localDelivery")}
          </p>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          type="datetime-local"
          label={t("startsAt")}
          hint={t("startsAtHint")}
          value={values.startsAt}
          error={error("startsAt")}
          onValue={(v) => set("startsAt", v)}
        />
        <TextField
          type="datetime-local"
          label={t("endsAt")}
          hint={t("endsAtHint")}
          value={values.endsAt}
          error={error("endsAt")}
          onValue={(v) => set("endsAt", v)}
        />
        <TextField
          inputMode="decimal"
          label={t("minSubtotal")}
          hint={t("minSubtotalHint")}
          value={values.minSubtotal}
          error={error("minSubtotal")}
          onValue={(v) => set("minSubtotal", v)}
        />
        <TextField
          label={t("banner")}
          hint={t("bannerHint")}
          maxLength={120}
          value={values.banner}
          error={error("banner")}
          onValue={(v) => set("banner", v)}
        />
      </div>
    </SettingsForm>
  );
}

export function CourierHintForm({ initial, canEdit }: Props<CourierHintValues>) {
  const t = useTranslations("admin.settings.courierHint");
  const form = useSettingsForm({
    schema: courierHintSchema,
    initial,
    action: saveCourierHint,
    success: t("saved"),
  });
  return (
    <SettingsForm
      title={t("title")}
      description={t("description")}
      canEdit={canEdit}
      pending={form.pending}
      onSubmit={form.submit}
      saveLabel={t("save")}
    >
      <TextField
        label={t("hint")}
        maxLength={80}
        value={form.values.hint}
        error={form.error("hint")}
        onValue={(v) => form.set("hint", v)}
      />
    </SettingsForm>
  );
}
