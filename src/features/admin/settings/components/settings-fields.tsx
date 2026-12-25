"use client";

import { useTranslations } from "next-intl";
import { useId, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export const selectClass =
  "min-h-12 w-full rounded-lg border border-border bg-surface px-3 text-body-lg text-text-primary";

/** A titled card. */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 lg:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-h3 text-text-primary">
          {title}
        </h2>
        {description && <p className="text-body text-text-secondary">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** A section that saves on its own; read-only (no Save button) without `canEdit`. */
export function SettingsForm({
  canEdit,
  pending,
  onSubmit,
  saveLabel,
  children,
  ...section
}: {
  title: string;
  description?: ReactNode;
  canEdit: boolean;
  pending: boolean;
  onSubmit: (event: FormEvent) => void;
  saveLabel: string;
  children: ReactNode;
}) {
  const t = useTranslations("admin.settings");
  return (
    <SettingsSection {...section}>
      <form noValidate onSubmit={onSubmit}>
        <fieldset disabled={!canEdit || pending} className="flex min-w-0 flex-col gap-4">
          {children}
          {canEdit && (
            <Button type="submit" className="self-stretch sm:self-start">
              {pending ? t("saving") : saveLabel}
            </Button>
          )}
        </fieldset>
      </form>
    </SettingsSection>
  );
}

type TextFieldProps = Omit<ComponentProps<typeof Input>, "id" | "onChange" | "value"> & {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onValue: (value: string) => void;
};

export function TextField({ label, hint, error, onValue, className, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      {(control) => (
        <Input
          autoComplete="off"
          {...input}
          {...control}
          onChange={(event) => onValue(event.target.value)}
        />
      )}
    </Field>
  );
}

export function CheckField({
  label,
  checked,
  onChecked,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChecked: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-body-lg text-text-primary">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-brand"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChecked(event.target.checked)}
      />
      {label}
    </label>
  );
}
