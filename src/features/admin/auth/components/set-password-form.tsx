"use client";

import { CircleAlert, CircleCheck, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { setPasswordFromLink } from "../password-link";
import { MIN_PASSWORD, setPasswordSchema } from "../schemas";

// The token is after the "#", which browsers never send to a server, so it stays out of logs.
const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readToken = () => window.location.hash.slice(1);

function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function SetPasswordForm() {
  const t = useTranslations("admin.auth.invite");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const token = useSyncExternalStore(subscribe, readToken, () => null);
  const [values, setValues] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="flex items-start gap-2 text-body-lg text-text-primary">
          <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
          {t("done")}
        </p>
        <Link href="/admin/login" className={buttonVariants({ block: true })}>
          {t("signIn")}
        </Link>
      </div>
    );
  }
  if (token === "") return <Problem>{t("linkInvalid")}</Problem>;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = setPasswordSchema.safeParse({ ...values, token });
    setErrors(
      Object.fromEntries(
        parsed.error?.issues.map((issue) => [String(issue.path[0]), issue.message]) ?? [],
      ),
    );
    if (!parsed.success) return;
    startTransition(async () => {
      const result = await setPasswordFromLink(parsed.data);
      if (result.ok) {
        window.history.replaceState(null, "", window.location.pathname);
        setDone(true);
      } else setError(tRoot(result.fieldErrors?.form?.[0] ?? result.message));
    });
  };
  const field = (name: "password" | "confirm") => (
    <Field
      id={`set-${name}`}
      label={t(name)}
      hint={name === "password" ? t("hint", { min: MIN_PASSWORD }) : undefined}
      error={errors[name] && tv(errors[name], { min: MIN_PASSWORD })}
    >
      {(control) => (
        <Input
          {...control}
          type="password"
          autoComplete="new-password"
          icon={<LockKeyhole />}
          value={values[name]}
          onChange={(event) => setValues({ ...values, [name]: event.target.value })}
        />
      )}
    </Field>
  );
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {field("password")}
      {field("confirm")}
      {error && <Problem>{error}</Problem>}
      <Button type="submit" block disabled={pending || !token}>
        {pending ? t("saving") : t("save")}
      </Button>
    </form>
  );
}
