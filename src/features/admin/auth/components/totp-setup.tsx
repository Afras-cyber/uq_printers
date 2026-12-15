"use client";

import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CopyCodeButton } from "@/features/checkout/components/copy-code-button";
import {
  confirmTotpEnrollment,
  signOut,
  startTotpEnrollment,
  type TotpEnrollment,
} from "../actions";
import { totpSchema } from "../schemas";
import { useAuthStep } from "./sign-in-form";
import { TotpCodeField } from "./totp-code-field";

/** Owner 2FA setup: QR code (or key) → first code → signed in at aal2. */
export function TotpSetup({ next }: { next?: string }) {
  const t = useTranslations("admin.auth.setup");
  const tAuth = useTranslations("admin.auth");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const goTo = useAuthStep();
  const [pending, startTransition] = useTransition();
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    setError(null);
    startTransition(async () => {
      const res = await startTotpEnrollment({ next });
      if (res.ok) setEnrollment(res.data);
      else setError(tRoot(res.message));
    });
  };

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) return;
    setError(null);
    setCodeError(null);
    const parsed = totpSchema.safeParse({ code, next });
    if (!parsed.success) {
      setCodeError(tv(parsed.error.issues[0]?.message ?? "totpInvalid"));
      return;
    }
    startTransition(async () => {
      const res = await confirmTotpEnrollment({ ...parsed.data, factorId: enrollment.factorId });
      if (res.ok) return goTo(res.data);
      setCode("");
      const fieldKey = res.fieldErrors?.code?.[0];
      if (fieldKey) setCodeError(tv(fieldKey));
      else setError(tRoot(res.message));
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {!enrollment ? (
        <Button block onClick={start} disabled={pending}>
          {pending ? t("starting") : t("start")}
        </Button>
      ) : (
        <form noValidate onSubmit={confirm} className="flex flex-col gap-5">
          <p className="text-body-lg text-text-primary">{t("scan")}</p>
          {/* The QR code is an SVG data URI from Supabase Auth; a white tile keeps it scannable in dark mode. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enrollment.qrCode}
            alt={t("qrAlt")}
            width={192}
            height={192}
            className="mx-auto size-48 rounded-xl bg-white p-2"
          />
          <div className="flex flex-col gap-2">
            <p className="text-body text-text-secondary">{t("manual")}</p>
            <div className="flex items-center gap-2">
              <code
                data-testid="totp-secret"
                className="min-w-0 flex-1 break-all rounded-lg bg-surface-alt px-3 py-2 text-body text-text-primary"
              >
                {enrollment.secret}
              </code>
              <CopyCodeButton code={enrollment.secret} label={t("copyKey")} copied={t("copied")} />
            </div>
          </div>
          <p className="text-body-lg text-text-primary">{t("enter")}</p>
          <TotpCodeField
            id="admin-totp-setup"
            label={tAuth("totp.code")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={codeError ?? undefined}
          />
          <Button type="submit" block disabled={pending}>
            {pending ? t("confirming") : t("confirm")}
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      <form action={signOut}>
        <Button type="submit" variant="ghost" block>
          {tAuth("totp.otherAccount")}
        </Button>
      </form>
    </div>
  );
}
