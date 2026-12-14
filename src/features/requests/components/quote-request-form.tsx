"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, Images } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { TurnstileWidget } from "@/components/shared/turnstile-widget";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FileDropzone } from "@/features/uploads/components/file-dropzone";
import { useFileUploads } from "@/features/uploads/use-file-uploads";
import { getDesignForQuote, submitQuoteRequest, type SentRequest } from "../actions";
import {
  quoteFormSchema,
  type QuoteFormInput,
  type QuoteFormValues,
  type RequestVariant,
} from "../schemas";
import { useSavedForm } from "../use-saved-form";
import { RequestSent } from "./request-sent";

/** A picker group's URL key and its values (first = default), as the pickers use them. */
export type OptionKey = { key: string; values: string[] };

type QuoteRequestFormProps = {
  variant: RequestVariant;
  serviceSlug: string;
  serviceName: string;
  optionKeys: OptionKey[];
};

const FIELD_ORDER = [
  "name",
  "phone",
  "description",
  "quantity",
  "paperSize",
  "date",
  "notes",
] as const;

/**
 * Quote request on a service page (Figma: invitations/certificates "Request a quote",
 * photocopy "Send your file", other printing "Tell us what you need"). Picker choices and the
 * starting design come from the URL; answers are kept in sessionStorage until sent.
 */
export function QuoteRequestForm({
  variant,
  serviceSlug,
  serviceName,
  optionKeys,
}: QuoteRequestFormProps) {
  const t = useTranslations("requests");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const tServices = useTranslations("services.request");

  const parsers = useMemo(
    () =>
      Object.fromEntries(
        optionKeys.map(({ key, values }) => [
          key,
          parseAsStringLiteral(values).withDefault(values[0] ?? ""),
        ]),
      ),
    [optionKeys],
  );
  const [options] = useQueryStates(parsers);
  const [designSlug] = useQueryState("design", parseAsString);
  const design = useQuery({
    queryKey: ["quote-design", designSlug],
    queryFn: () => getDesignForQuote(designSlug),
    enabled: !!designSlug,
    staleTime: Infinity,
  });
  const startingDesign = design.data?.serviceSlug === serviceSlug ? design.data : null;

  const uploads = useFileUploads("print");
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [token, setToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [honeypot, setHoneypot] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [sent, setSent] = useState<SentRequest | null>(null);
  const [pending, startTransition] = useTransition();

  const form = useForm<QuoteFormInput, unknown, QuoteFormValues>({
    resolver: zodResolver(quoteFormSchema),
    defaultValues: {
      variant,
      name: "",
      phone: "",
      quantity: "",
      date: "",
      notes: "",
      description: "",
      paperSize: variant === "file" ? "a4" : undefined,
    },
    shouldFocusError: false,
  });
  const clearSaved = useSavedForm(`up_request_${serviceSlug}`, form);
  const { errors } = form.formState;
  const err = (key?: string) => (key ? tv(key) : undefined);

  const focusFirst = (fields: readonly string[]) => {
    const first = FIELD_ORDER.find((f) => fields.includes(f));
    if (first) form.setFocus(first);
  };

  const onSubmit = form.handleSubmit(
    () => {
      setSubmitError(null);
      setFilesError(null);
      if (variant === "file" && uploads.fileIds.length === 0) {
        setFilesError(tv("fileRequired"));
        return;
      }
      if (uploads.busy) {
        setSubmitError(t("waitForUploads"));
        return;
      }
      if (!token) {
        setSubmitError(tv("botCheck"));
        return;
      }
      const files = uploads.items.flatMap((i) =>
        i.status === "done" && i.fileId ? [{ fileId: i.fileId, name: i.name }] : [],
      );
      startTransition(async () => {
        // The raw inputs: the server parses them again with the same schema.
        const res = await submitQuoteRequest({
          ...form.getValues(),
          variant,
          serviceSlug,
          options,
          designSlug: startingDesign?.slug,
          files,
          idempotencyKey,
          turnstileToken: token,
          company: honeypot,
        });
        if (res.ok) {
          clearSaved();
          setSent(res.data);
          return;
        }
        setTurnstileReset((n) => n + 1);
        if (res.code === "validation" && res.fieldErrors) {
          const fields = FIELD_ORDER.filter((f) => res.fieldErrors?.[f]);
          for (const f of fields) form.setError(f, { message: res.fieldErrors[f][0] });
          if (res.fieldErrors.files) setFilesError(tv("fileRequired"));
          focusFirst(fields);
        }
        setSubmitError(tRoot(res.message));
        // A fresh key, so a corrected retry is a new request rather than a replay.
        setIdempotencyKey(crypto.randomUUID());
      });
    },
    (fieldErrors) => focusFirst(Object.keys(fieldErrors)),
  );

  if (sent) {
    return (
      <RequestSent
        code={sent.code}
        kind="quote"
        missingFiles={sent.filesAttached < sent.filesSent}
      />
    );
  }

  const text = (field: "name" | "notes" | "description", placeholder: string, label: string) => (
    <Field id={`${field}-${serviceSlug}`} label={label} error={err(errors[field]?.message)}>
      {(control) => <Input {...control} placeholder={placeholder} {...form.register(field)} />}
    </Field>
  );
  const quantityLabel = variant === "file" ? t("fields.copies") : t("fields.quantity");
  const dateLabel = variant === "custom" ? t("fields.neededBy") : t("fields.eventDate");

  return (
    <Card className="p-5">
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
        aria-label={tServices(`titles.${variant}`)}
      >
        {startingDesign && (
          <p className="flex items-center gap-2 rounded-2xl bg-brand-soft px-4 py-3 text-body text-text-primary">
            <Images aria-hidden="true" className="size-5 shrink-0 text-accent" />
            {t("startingDesign", { title: startingDesign.title })}
          </p>
        )}
        {text("name", t("fields.namePlaceholder"), t("fields.name"))}
        <Field
          id={`phone-${serviceSlug}`}
          label={t("fields.phone")}
          error={err(errors.phone?.message)}
        >
          {(control) => (
            <Input
              {...control}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t("fields.phonePlaceholder")}
              {...form.register("phone")}
            />
          )}
        </Field>
        {variant === "custom" &&
          text("description", t("fields.descriptionPlaceholder"), t("fields.description"))}
        <div className="grid grid-cols-2 gap-4">
          <Field
            id={`quantity-${serviceSlug}`}
            label={quantityLabel}
            error={err(errors.quantity?.message)}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="numeric"
                placeholder={
                  variant === "quote"
                    ? t("fields.quantityPlaceholder")
                    : t("fields.copiesPlaceholder")
                }
                {...form.register("quantity")}
              />
            )}
          </Field>
          {variant === "file" ? (
            <Field
              id={`paper-size-${serviceSlug}`}
              label={t("fields.paperSize")}
              error={err(errors.paperSize?.message)}
            >
              {(control) => (
                <select
                  {...control}
                  className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-body-lg text-text-primary"
                  {...form.register("paperSize")}
                >
                  <option value="a4">{t("paperSizes.a4")}</option>
                  <option value="a3">{t("paperSizes.a3")}</option>
                </select>
              )}
            </Field>
          ) : (
            <Field id={`date-${serviceSlug}`} label={dateLabel} error={err(errors.date?.message)}>
              {(control) => <Input {...control} type="date" {...form.register("date")} />}
            </Field>
          )}
        </div>
        {variant === "quote" && text("notes", t("fields.notesPlaceholder"), t("fields.notes"))}

        <FileDropzone
          purpose="print"
          title={t(`upload.${variant}`)}
          items={uploads.items}
          full={uploads.full}
          onAdd={uploads.add}
          onRemove={uploads.remove}
          error={filesError ?? undefined}
        />

        {/* Honeypot: people never see or fill it. */}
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
          {pending ? t("sending") : t(`submit.${variant}`)}
        </Button>
        {variant !== "file" && (
          <>
            <WhatsAppButton message={tServices("whatsappMessage", { service: serviceName })} block>
              {tServices("whatsapp")}
            </WhatsAppButton>
            <p className="text-center text-small text-text-secondary">{tServices("noCharge")}</p>
          </>
        )}
      </form>
    </Card>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
