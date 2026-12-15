"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { parseAsStringLiteral, useQueryStates } from "nuqs";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { TurnstileWidget } from "@/components/shared/turnstile-widget";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatLKR } from "@/lib/money";
import { submitReloadOrder } from "../actions";
import {
  reloadFormSchema,
  rupeesToCents,
  type ReloadFormInput,
  type ReloadFormValues,
} from "../schemas";
import { useSavedForm } from "../use-saved-form";
import { FormError } from "./quote-request-form";
import { RequestSent } from "./request-sent";

type ReloadRequestFormProps = {
  providers: string[];
  /** Picker values: preset cents as strings, then "other". */
  amounts: string[];
  minCents: number;
  maxCents: number;
};

const FIELD_ORDER = ["name", "reloadPhone", "customAmount"] as const;

/**
 * Mobile reload request (Service – Mobile reload – Light.png): network and amount come from
 * the pickers in the URL; the reloaded number is also the tracking number. Prepaid by bank
 * transfer; "I will visit the shop" just points to the shop.
 */
export function ReloadRequestForm({
  providers,
  amounts,
  minCents,
  maxCents,
}: ReloadRequestFormProps) {
  const t = useTranslations("requests");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const tServices = useTranslations("services");

  const parsers = useMemo(
    () => ({
      network: parseAsStringLiteral(providers).withDefault(providers[0] ?? ""),
      amount: parseAsStringLiteral(amounts).withDefault(amounts[0] ?? ""),
    }),
    [providers, amounts],
  );
  const [{ network, amount }] = useQueryStates(parsers);

  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [token, setToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [honeypot, setHoneypot] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ code: string; amountCents: number } | null>(null);
  const [pending, startTransition] = useTransition();

  const form = useForm<ReloadFormInput, unknown, ReloadFormValues>({
    resolver: zodResolver(reloadFormSchema),
    defaultValues: { name: "", reloadPhone: "", customAmount: "" },
    shouldFocusError: false,
  });
  const clearSaved = useSavedForm("up_request_mobile-reload", form);
  const customAmount = useWatch({ control: form.control, name: "customAmount" });
  const { errors } = form.formState;
  const isOther = amount === "other";
  const range = {
    min: formatLKR(minCents, { cents: "auto" }),
    max: formatLKR(maxCents, { cents: "auto" }),
  };

  const amountCents = isOther ? rupeesToCents(customAmount ?? "") : Number(amount);
  const amountValid = amountCents !== null && amountCents >= minCents && amountCents <= maxCents;

  const focusFirst = (fields: readonly string[]) => {
    const first = FIELD_ORDER.find((f) => fields.includes(f));
    if (first) form.setFocus(first);
  };

  const onSubmit = form.handleSubmit(
    () => {
      setSubmitError(null);
      if (!amountValid) {
        form.setError("customAmount", { message: "amountRange" });
        form.setFocus("customAmount");
        return;
      }
      if (!token) {
        setSubmitError(tv("botCheck"));
        return;
      }
      startTransition(async () => {
        const res = await submitReloadOrder({
          name: form.getValues("name"),
          reloadPhone: form.getValues("reloadPhone"),
          provider: network,
          amountCents,
          idempotencyKey,
          turnstileToken: token,
          company: honeypot,
        });
        if (res.ok) {
          clearSaved();
          setSent({ code: res.data.code, amountCents });
          return;
        }
        setTurnstileReset((n) => n + 1);
        setIdempotencyKey(crypto.randomUUID());
        if (res.code === "validation" && res.fieldErrors) {
          if (res.fieldErrors.name) form.setError("name", { message: res.fieldErrors.name[0] });
          if (res.fieldErrors.reloadPhone) {
            form.setError("reloadPhone", { message: res.fieldErrors.reloadPhone[0] });
          }
          if (res.fieldErrors.amount) form.setError("customAmount", { message: "amountRange" });
          focusFirst(Object.keys(res.fieldErrors));
        }
        setSubmitError(tRoot(res.message));
      });
    },
    (fieldErrors) => focusFirst(Object.keys(fieldErrors)),
  );

  if (sent) {
    return (
      <RequestSent
        code={sent.code}
        kind="reload"
        amount={formatLKR(sent.amountCents, { cents: "auto" })}
      />
    );
  }

  const err = (key?: string) => (key ? tv(key, range) : undefined);
  const networkName = tServices.has(`reload.providers.${network}`)
    ? tServices(`reload.providers.${network}`)
    : network;

  return (
    <Card className="p-5">
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
        aria-label={tServices("request.titles.reload")}
      >
        {isOther && (
          <Field
            id="reload-amount"
            label={t("fields.customAmount")}
            hint={t("fields.customAmountHint", range)}
            error={err(errors.customAmount?.message)}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="numeric"
                placeholder={t("fields.customAmountPlaceholder")}
                {...form.register("customAmount")}
              />
            )}
          </Field>
        )}
        <Field id="reload-name" label={t("fields.name")} error={err(errors.name?.message)}>
          {(control) => (
            <Input
              {...control}
              autoComplete="name"
              placeholder={t("fields.namePlaceholder")}
              {...form.register("name")}
            />
          )}
        </Field>
        <Field
          id="reload-phone"
          label={t("fields.reloadPhone")}
          hint={t("fields.reloadPhoneHint")}
          error={err(errors.reloadPhone?.message)}
        >
          {(control) => (
            <Input
              {...control}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t("fields.phonePlaceholder")}
              {...form.register("reloadPhone")}
            />
          )}
        </Field>
        <p
          data-reload-summary=""
          className="rounded-2xl bg-surface-alt px-4 py-3 text-body text-text-primary"
        >
          {amountValid
            ? t("reloadSummary", {
                network: networkName,
                amount: formatLKR(amountCents, { cents: "auto" }),
              })
            : t("reloadPickAmount", range)}
        </p>

        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <input
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>
        <TurnstileWidget onToken={setToken} resetKey={turnstileReset} label={t("botCheckLabel")} />
        {submitError && <FormError>{submitError}</FormError>}

        <Button type="submit" block disabled={pending}>
          {pending ? t("sending") : t("submit.reload")}
        </Button>
        <Link href="/contact" className={buttonVariants({ variant: "secondary", block: true })}>
          {t("visitShop")}
        </Link>
      </form>
    </Card>
  );
}
