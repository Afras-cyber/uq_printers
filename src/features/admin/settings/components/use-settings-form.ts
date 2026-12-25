"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import type { ActionResult } from "@/lib/action";

/** Runs a settings action: success → toast and re-read the page; failure → a toast and field errors. */
export function useSettingsAction() {
  const router = useRouter();
  const t = useTranslations("admin.settings.errors");
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const text = (key: string) => (t.has(key) ? t(key) : t("validation"));

  function run(action: () => Promise<ActionResult<unknown>>, success: string, onDone?: () => void) {
    setErrors({});
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(success);
        onDone?.();
        router.refresh();
        return;
      }
      const fields = Object.entries(result.fieldErrors ?? {}).flatMap(([field, messages]) =>
        messages[0] ? [[field, messages[0]] as const] : [],
      );
      setErrors(Object.fromEntries(fields));
      toast.error(text(fields[0]?.[1] ?? result.code));
    });
  }

  return {
    pending,
    run,
    setErrors,
    /** Translated message for a field, if it has one. */
    error: (field: string) => (errors[field] ? text(errors[field]) : undefined),
  };
}

/** State, browser-side validation and saving for one settings form. */
export function useSettingsForm<Values extends object>({
  schema,
  initial,
  action,
  success,
  confirm,
  afterSave,
  onDone,
}: {
  schema: z.ZodType<unknown, Values>;
  initial: Values;
  action: (values: Values) => Promise<ActionResult<unknown>>;
  success: string;
  /** Question asked before saving a change with real-world consequences. */
  confirm?: string;
  /** Fields to reset once saved, for a form that adds one row after another. */
  afterSave?: Partial<Values>;
  onDone?: () => void;
}) {
  const [values, setValues] = useState(initial);
  const { pending, run, error, setErrors } = useSettingsAction();

  return {
    values,
    pending,
    error,
    set: <K extends keyof Values>(key: K, value: Values[K]) =>
      setValues((current) => ({ ...current, [key]: value })),
    submit(event: React.FormEvent) {
      event.preventDefault();
      const parsed = schema.safeParse(values);
      if (!parsed.success) {
        // First message per field.
        setErrors(
          Object.fromEntries(
            parsed.error.issues.toReversed().map((issue) => [String(issue.path[0]), issue.message]),
          ),
        );
        return;
      }
      if (confirm && !window.confirm(confirm)) return;
      run(
        () => action(values),
        success,
        () => {
          if (afterSave) setValues((current) => ({ ...current, ...afterSave }));
          onDone?.();
        },
      );
    },
  };
}
