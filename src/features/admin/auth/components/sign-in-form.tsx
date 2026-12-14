"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, LockKeyhole, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signIn, type AuthStep } from "../actions";
import { signInSchema, type SignInInput, type SignInValues } from "../schemas";

/** Shared by both sign-in steps: go where the server says. */
export function useAuthStep() {
  const router = useRouter();
  return (step: AuthStep) => {
    if (step.step === "done") router.replace(step.next);
    else if (step.step === "enroll") router.replace("/admin/login/setup");
    else router.refresh(); // the login page now renders the code step
  };
}

/** /admin/login step 1 (Plan §11.2): email + password. */
export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("admin.auth");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const goTo = useAuthStep();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<SignInInput, unknown, SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "", next },
  });
  const { errors } = form.formState;

  const submit = (values: SignInValues) => {
    setError(null);
    startTransition(async () => {
      const res = await signIn(values);
      if (res.ok) return goTo(res.data);
      form.setValue("password", "");
      setError(tRoot(res.fieldErrors?.form?.[0] ?? res.message));
    });
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-5">
      <Field
        id="admin-email"
        label={t("email")}
        error={errors.email?.message && tv(errors.email.message)}
      >
        {(control) => (
          <Input
            {...control}
            {...form.register("email")}
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            icon={<Mail />}
          />
        )}
      </Field>
      <Field
        id="admin-password"
        label={t("password")}
        error={errors.password?.message && tv(errors.password.message)}
      >
        {(control) => (
          <Input
            {...control}
            {...form.register("password")}
            type="password"
            autoComplete="current-password"
            icon={<LockKeyhole />}
          />
        )}
      </Field>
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
  );
}
