"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";

type FieldErrors = Record<string, string | undefined>;

/**
 * Runs a customer action: success → toast + re-read the page; failure → field errors under
 * the inputs and a message in admin wording. Dialogs stay open on failure.
 */
export function useCustomerAction() {
  const router = useRouter();
  const t = useTranslations("admin.customers.errors");
  const tv = useTranslations("validation");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function run<T>(
    action: () => Promise<ActionResult<T>>,
    success: string | null,
    onDone?: (data: T) => void,
    { refresh = true }: { refresh?: boolean } = {},
  ) {
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        if (success) toast.success(success);
        onDone?.(result.data);
        if (refresh) router.refresh();
        return;
      }
      const fields: FieldErrors = {};
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        const key = messages[0];
        if (key) fields[field] = tv.has(key) ? tv(key) : t.has(key) ? t(key) : key;
      }
      setFieldErrors(fields);
      // A conflict names its reason (open orders, already anonymised).
      const reason = result.fieldErrors?.reason?.[0];
      setError(
        reason && t.has(reason) ? t(reason) : t.has(result.code) ? t(result.code) : t("server"),
      );
    });
  }

  function reset() {
    setError(null);
    setFieldErrors({});
  }

  return { pending, error, fieldErrors, run, reset };
}
