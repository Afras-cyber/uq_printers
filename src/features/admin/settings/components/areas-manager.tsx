"use client";

import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatLKR, parseRupeesToCents } from "@/lib/money";
import { deleteDeliveryArea, saveDeliveryArea } from "../actions";
import type { AdminArea } from "../queries";
import { areaSchema, type AreaValues } from "../schemas";
import { CheckField, SettingsSection, TextField } from "./settings-fields";
import { useSettingsAction, useSettingsForm } from "./use-settings-form";

function AreaDialog({ initial, onClose }: { initial: AreaValues; onClose: () => void }) {
  const t = useTranslations("admin.settings.areas");
  const tc = useTranslations("common.actions");
  const formId = useId();
  const form = useSettingsForm({
    schema: areaSchema,
    initial,
    action: saveDeliveryArea,
    success: t("saved"),
    onDone: onClose,
  });
  const remove = useSettingsAction();
  const pending = form.pending || remove.pending;
  const { values, set, error } = form;
  const { id } = initial;

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={id ? t("editTitle") : t("newTitle")}
      footer={
        <>
          <Button variant="secondary" block onClick={onClose}>
            {tc("close")}
          </Button>
          <Button type="submit" form={formId} block disabled={pending}>
            {pending ? t("saving") : t("save")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={form.submit}>
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
          <TextField
            label={t("name")}
            maxLength={80}
            value={values.name}
            error={error("name")}
            onValue={(v) => set("name", v)}
          />
          <div className="flex flex-col">
            <CheckField
              label={t("localDelivery")}
              checked={values.localDelivery}
              onChecked={(v) => set("localDelivery", v)}
            />
            {values.localDelivery && (
              <CheckField
                label={t("codAllowed")}
                checked={values.codAllowed}
                onChecked={(v) => set("codAllowed", v)}
              />
            )}
            <CheckField
              label={t("freeDeliveryEligible")}
              checked={values.freeDeliveryEligible}
              onChecked={(v) => set("freeDeliveryEligible", v)}
            />
            <CheckField
              label={t("isActive")}
              checked={values.isActive}
              onChecked={(v) => set("isActive", v)}
            />
          </div>
          {values.localDelivery ? (
            <>
              <TextField
                inputMode="decimal"
                label={t("fee")}
                hint={t("feeHint")}
                value={values.fee}
                error={error("fee")}
                onValue={(v) => set("fee", v)}
              />
              <TextField
                inputMode="decimal"
                label={t("codFee")}
                hint={t("codFeeHint")}
                value={values.codFee}
                error={error("codFee")}
                onValue={(v) => set("codFee", v)}
              />
            </>
          ) : (
            <p className="text-body text-text-secondary">{t("courierNote")}</p>
          )}
          <TextField
            inputMode="numeric"
            label={t("sort")}
            hint={t("sortHint")}
            value={values.sort}
            error={error("sort")}
            onValue={(v) => set("sort", v)}
          />
          {id && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start text-danger"
              onClick={() => {
                if (!window.confirm(t("deleteConfirm", { name: initial.name }))) return;
                remove.run(() => deleteDeliveryArea({ id }), t("deleted"), onClose);
              }}
            >
              {t("delete")}
            </Button>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}

export function AreasManager({ areas, canEdit }: { areas: AdminArea[]; canEdit: boolean }) {
  const t = useTranslations("admin.settings.areas");
  const [editing, setEditing] = useState<AreaValues | null>(null);
  const money = (rupees: string) => formatLKR(parseRupeesToCents(rupees) ?? 0, { cents: "auto" });
  const blank: AreaValues = {
    name: "",
    localDelivery: true,
    codAllowed: true,
    fee: "0",
    codFee: "",
    freeDeliveryEligible: true,
    sort: String(Math.max(0, ...areas.map((area) => Number(area.sort))) + 1),
    isActive: true,
  };

  return (
    <SettingsSection title={t("title")} description={t("description")}>
      {areas.length === 0 ? (
        <p className="text-body text-text-secondary">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {areas.map((area) => (
            <li key={area.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 text-body-lg font-medium wrap-break-word text-text-primary">
                  {area.name}
                  {!area.isActive && <Badge>{t("hidden")}</Badge>}
                </span>
                <span className="text-body text-text-secondary">
                  {area.localDelivery
                    ? [
                        t("summary.local", { fee: money(area.fee) }),
                        area.codAllowed ? t("summary.cod") : t("summary.noCod"),
                        ...(area.codFee ? [t("summary.codFee", { fee: money(area.codFee) })] : []),
                      ].join(" · ")
                    : t("summary.courier")}
                  {!area.freeDeliveryEligible && ` · ${t("summary.noFree")}`}
                </span>
              </div>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("edit", { name: area.name })}
                  onClick={() => setEditing(area)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <Button
          variant="secondary"
          className="self-stretch sm:self-start"
          onClick={() => setEditing(blank)}
        >
          <Plus aria-hidden="true" />
          {t("new")}
        </Button>
      )}
      {editing && <AreaDialog initial={editing} onClose={() => setEditing(null)} />}
    </SettingsSection>
  );
}
