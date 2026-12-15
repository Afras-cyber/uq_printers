"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { signOut, verifyTotp } from "../actions";
import { totpSchema, type TotpInput, type TotpValues } from "../schemas";
import { useAuthStep } from "./sign-in-form";
import { TotpCodeField } from "./totp-code-field";

/** /admin/login step 2: the authenticator code for an account with 2FA. */
export function TotpForm({ next }: { next?: string }) {
  const t = useTranslations("admin.auth.totp");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const goTo = useAuthStep();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<TotpInput, unknown, TotpValues>({
    resolver: zodResolver(totpSchema),
    defaultValues: { code: "", next },
  });
  const fieldError = form.formState.errors.code?.message;

  const submit = (values: TotpValues) => {
    setError(null);
    startTransition(async () => {
      const res = await verifyTotp(values);
      if (res.ok) return goTo(res.data);
      form.setValue("code", "");
      const codeError = res.fieldErrors?.code?.[0];
      if (codeError) form.setError("code", { message: codeError }, { shouldFocus: true });
      else setError(tRoot(res.fieldErrors?.form?.[0] ?? res.message));
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-5">
        <TotpCodeField
          id="admin-totp"
          label={t("code")}
          error={fieldError && tv(fieldError)}
          autoFocus
          {...form.register("code")}
        />
        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}
        <Button type="submit" block disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>
      <form action={signOut}>
        <Button type="submit" variant="ghost" block>
          {t("otherAccount")}
        </Button>
      </form>
    </div>
  );
}
