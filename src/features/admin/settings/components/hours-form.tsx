"use client";

import { CircleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { formatWeekday } from "@/features/shop-status/format";
import { saveHours, setEmergencyClosed } from "../actions";
import { daySchema, emergencySchema, type DayValues, type EmergencyValues } from "../schemas";
import { CheckField, SettingsForm, TextField } from "./settings-fields";
import { useSettingsAction, useSettingsForm } from "./use-settings-form";

export function EmergencyForm({
  initial,
  canEdit,
}: {
  initial: EmergencyValues;
  canEdit: boolean;
}) {
  const t = useTranslations("admin.settings.emergency");
  const form = useSettingsForm({
    schema: emergencySchema,
    initial,
    action: setEmergencyClosed,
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
      <CheckField
        label={t("closed")}
        checked={form.values.closed}
        onChecked={(value) => form.set("closed", value)}
      />
      <TextField
        label={t("message")}
        hint={t("messageHint")}
        maxLength={200}
        value={form.values.message}
        error={form.error("message")}
        onValue={(value) => form.set("message", value)}
      />
    </SettingsForm>
  );
}

const sameDay = (a: DayValues, b: DayValues) =>
  a.isClosed === b.isClosed && a.opens === b.opens && a.closes === b.closes;

export function HoursForm({ initial, canEdit }: { initial: DayValues[]; canEdit: boolean }) {
  const t = useTranslations("admin.settings");
  const format = useFormatter();
  const [days, setDays] = useState(initial);
  const { pending, run, error, setErrors } = useSettingsAction();

  const change = (weekday: number, patch: Partial<DayValues>) =>
    setDays((current) =>
      current.map((day) => (day.weekday === weekday ? { ...day, ...patch } : day)),
    );

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const failed = days.flatMap((day) => {
      const issue = daySchema.safeParse(day).error?.issues[0];
      return issue ? [[String(day.weekday), issue.message]] : [];
    });
    setErrors(Object.fromEntries(failed));
    if (failed.length) return;
    // An unchanged form still answers the click; the first day is a harmless no-op write.
    const changed = days.filter((day, index) => !sameDay(day, initial[index]!));
    run(() => saveHours({ days: changed.length ? changed : days.slice(0, 1) }), t("hours.saved"));
  }

  return (
    <SettingsForm
      title={t("hours.title")}
      description={t("hours.description")}
      canEdit={canEdit}
      pending={pending}
      onSubmit={submit}
      saveLabel={t("hours.save")}
    >
      <ul className="flex flex-col divide-y divide-border">
        {days.map((day) => {
          const name = formatWeekday(format, day.weekday, "long");
          const message = error(String(day.weekday));
          const errorId = `hours-error-${day.weekday}`;
          const time = (key: "opens" | "closes") => (
            <Input
              type="time"
              className="w-auto min-w-0 flex-1 px-3"
              aria-label={t(`hours.${key}`, { day: name })}
              aria-invalid={message ? true : undefined}
              aria-describedby={message ? errorId : undefined}
              value={day[key]}
              onChange={(event) => change(day.weekday, { [key]: event.target.value })}
            />
          );
          return (
            <li key={day.weekday} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div
                role="group"
                aria-label={name}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex items-center justify-between gap-4 sm:w-64">
                  <span className="text-body-lg font-medium text-text-primary">{name}</span>
                  <CheckField
                    label={t("hours.closed")}
                    checked={day.isClosed}
                    onChecked={(isClosed) => change(day.weekday, { isClosed })}
                  />
                </div>
                {!day.isClosed && (
                  <div className="flex flex-1 items-center gap-2">
                    {time("opens")}
                    <span aria-hidden="true" className="text-text-secondary">
                      –
                    </span>
                    {time("closes")}
                  </div>
                )}
              </div>
              {message && (
                <p
                  id={errorId}
                  className="flex items-start gap-1.5 text-body font-medium text-danger"
                >
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {message}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </SettingsForm>
  );
}
