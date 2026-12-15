"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";

type Result = ActionResult<{ done: true }>;
type FieldErrors = Record<string, string | undefined>;

/**
 * Runs an order action: success → toast + re-read the page; failure → field errors under the
 * inputs and a message (admin wording for the ActionResult code). Dialogs stay open on failure.
 */
export function useOrderAction() {
  const router = useRouter();
  const t = useTranslations("admin.orders.errors");
  const tv = useTranslations("validation");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function run(action: () => Promise<Result>, success: string, onDone?: () => void) {
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(success);
        onDone?.();
        router.refresh();
        return;
      }
      const fields: FieldErrors = {};
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        const key = messages[0];
        if (key) fields[field] = tv.has(key) ? tv(key) : key;
      }
      setFieldErrors(fields);
      setError(t.has(result.code) ? t(result.code) : t("server"));
    });
  }

  function reset() {
    setError(null);
    setFieldErrors({});
  }

  return { pending, error, fieldErrors, run, reset };
}
