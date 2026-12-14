"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Hash, Phone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { TurnstileWidget } from "@/components/shared/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { trackOrder } from "../actions";
import { TRACK_PREFILL_KEY } from "../prefill";
import { trackOrderSchema, type TrackOrderInput, type TrackOrderValues } from "../schemas";

/**
 * /track (Track order – Light.png): phone + order ID → order cookie → /track/[code]. The home
 * shortcut hands its values over in sessionStorage; they are read once, cleared and sent.
 * `stayOnPage` (e.g. /order/[code]/payment) re-renders the current page with the cookie instead.
 */
export function TrackForm({
  initialCode,
  stayOnPage,
}: {
  initialCode?: string;
  stayOnPage?: boolean;
}) {
  const t = useTranslations("tracking.form");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [needsBotCheck, setNeedsBotCheck] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const form = useForm<TrackOrderInput, unknown, TrackOrderValues>({
    resolver: zodResolver(trackOrderSchema),
    defaultValues: { phone: "", code: initialCode ?? "" },
  });
  const { errors } = form.formState;

  const submit = (values: TrackOrderValues) => {
    setError(null);
    startTransition(async () => {
      const res = await trackOrder({ ...values, turnstileToken: token ?? undefined });
      if (res.ok) {
        const target = `/track/${res.data.code}`;
        // Already on that order's page (it asked for the phone): re-render it with the cookie.
        if (stayOnPage || window.location.pathname === target) router.refresh();
        else router.push(target);
        return;
      }
      if (res.fieldErrors?.botCheck) {
        setNeedsBotCheck(true);
        setTurnstileReset((n) => n + 1);
      }
      setError(tRoot(res.message));
    });
  };

  // Home quick-track hand-off: read once, clear, submit.
  const handedOff = useRef(false);
  useEffect(() => {
    if (handedOff.current) return;
    handedOff.current = true;
    try {
      const saved = sessionStorage.getItem(TRACK_PREFILL_KEY);
      sessionStorage.removeItem(TRACK_PREFILL_KEY);
      if (!saved) return;
      const parsed = trackOrderSchema.safeParse(JSON.parse(saved));
      if (parsed.success) {
        form.reset({ phone: parsed.data.phone, code: parsed.data.code });
        void form.handleSubmit(submit)();
      }
    } catch {
      // Nothing handed over.
    }
    // Runs once on mount by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errorText = (message?: string) => (message ? tv(message) : undefined);

  return (
    <Card className="p-5">
      <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-5">
        <Field id="track-phone" label={t("phone")} error={errorText(errors.phone?.message)}>
          {(control) => (
            <Input
              {...control}
              {...form.register("phone")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t("phonePlaceholder")}
              icon={<Phone />}
            />
          )}
        </Field>
        <Field id="track-code" label={t("code")} error={errorText(errors.code?.message)}>
          {(control) => (
            <Input
              {...control}
              {...form.register("code")}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder={t("codePlaceholder")}
              icon={<Hash />}
            />
          )}
        </Field>
        {needsBotCheck && (
          <TurnstileWidget onToken={setToken} resetKey={turnstileReset} label={t("botCheck")} />
        )}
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
    </Card>
  );
}
