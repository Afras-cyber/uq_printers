"use client";

import { Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { addClosure, removeClosure } from "../actions";
import type { AdminClosure } from "../queries";
import { CLOSURE_KINDS, closureSchema, type ClosureValues } from "../schemas";
import { selectClass, SettingsForm, SettingsSection, TextField } from "./settings-fields";
import { useSettingsAction, useSettingsForm } from "./use-settings-form";

function AddClosureForm({ today }: { today: string }) {
  const t = useTranslations("admin.settings.closures");
  const kindId = useId();
  const initial: ClosureValues = { date: "", kind: "poya", reason: t("reasons.poya") };
  const form = useSettingsForm({
    schema: closureSchema,
    initial,
    action: addClosure,
    success: t("added"),
    // Kind and reason stay, so a year of Poya days is one date after another.
    afterSave: { date: "" },
  });
  const { values } = form;
  return (
    <SettingsForm
      title={t("addTitle")}
      description={t("addDescription")}
      canEdit
      pending={form.pending}
      onSubmit={form.submit}
      saveLabel={t("add")}
    >
      <div className="grid gap-4 md:grid-cols-3">
        <TextField
          type="date"
          label={t("date")}
          min={today}
          value={values.date}
          error={form.error("date")}
          onValue={(value) => form.set("date", value)}
        />
        <Field id={kindId} label={t("kind")}>
          {(control) => (
            <select
              {...control}
              className={selectClass}
              value={values.kind}
              onChange={(event) => {
                const kind = event.target.value as ClosureValues["kind"];
                // Swap the suggested reason only while it is still a suggestion.
                if (CLOSURE_KINDS.some((k) => values.reason === t(`reasons.${k}`))) {
                  form.set("reason", t(`reasons.${kind}`));
                }
                form.set("kind", kind);
              }}
            >
              {CLOSURE_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {t(`kinds.${kind}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <TextField
          label={t("reason")}
          hint={t("reasonHint")}
          maxLength={80}
          value={values.reason}
          error={form.error("reason")}
          onValue={(value) => form.set("reason", value)}
        />
      </div>
    </SettingsForm>
  );
}

export function ClosuresManager({
  closures,
  today,
  canEdit,
}: {
  closures: AdminClosure[];
  today: string;
  canEdit: boolean;
}) {
  const t = useTranslations("admin.settings.closures");
  const format = useFormatter();
  const { pending, run } = useSettingsAction();
  const dateText = (date: string) =>
    format.dateTime(new Date(`${date}T00:00:00Z`), {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

  return (
    <>
      {canEdit && <AddClosureForm today={today} />}
      <SettingsSection title={t("listTitle")}>
        {closures.length === 0 ? (
          <p className="text-body text-text-secondary">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {closures.map((closure) => {
              const date = dateText(closure.date);
              return (
                <li key={closure.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-body-lg font-medium text-text-primary">{date}</span>
                    <span className="text-body wrap-break-word text-text-secondary">
                      {t(`kinds.${closure.kind}`)} · {closure.reason}
                    </span>
                  </div>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("remove", { date })}
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm(t("removeConfirm", { date }))) return;
                        run(() => removeClosure({ id: closure.id }), t("removed"));
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SettingsSection>
    </>
  );
}
