"use client";

import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export const textAreaClass =
  "w-full rounded-lg border border-border bg-surface px-4 py-3 text-body-lg text-text-primary placeholder:text-text-secondary aria-invalid:border-danger aria-invalid:bg-danger-soft";

type Base = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  pending: boolean;
  error: string | null;
  fieldErrors: Record<string, string | undefined>;
};

function Footer({
  confirmLabel,
  pending,
  danger,
  form,
  onCancel,
}: {
  confirmLabel: string;
  pending: boolean;
  danger?: boolean;
  form: string;
  onCancel: () => void;
}) {
  const t = useTranslations("admin.orders.actions");
  const tc = useTranslations("common.actions");
  return (
    <>
      <Button type="button" variant="secondary" block onClick={onCancel}>
        {tc("close")}
      </Button>
      <Button
        type="submit"
        form={form}
        variant={danger ? "danger" : "primary"}
        block
        disabled={pending}
      >
        {pending ? t("working") : confirmLabel}
      </Button>
    </>
  );
}

/** Cancel, decline or reject: one required reason the customer will see. */
export function ReasonDialog({
  onSubmit,
  danger = true,
  field = "note",
  ...base
}: Base & { onSubmit: (reason: string) => void; danger?: boolean; field?: string }) {
  const t = useTranslations("admin.orders.dialogs");
  const [reason, setReason] = useState("");
  const id = useId();
  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={base.title}
      description={base.description}
      footer={
        <Footer
          form={`${id}-form`}
          confirmLabel={base.confirmLabel}
          pending={base.pending}
          danger={danger}
          onCancel={() => base.onOpenChange(false)}
        />
      }
    >
      <form
        id={`${id}-form`}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(reason);
        }}
      >
        <Field id={`${id}-reason`} label={t("reason")} error={base.fieldErrors[field]}>
          {(control) => (
            <textarea
              {...control}
              rows={3}
              maxLength={500}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={textAreaClass}
            />
          )}
        </Field>
        {base.error && <ErrorText>{base.error}</ErrorText>}
      </form>
    </Dialog>
  );
}

/** Dispatch with optional courier name and tracking number (emailed to the customer). */
export function DispatchDialog({
  onSubmit,
  ...base
}: Base & { onSubmit: (courierName: string, trackingNumber: string) => void }) {
  const t = useTranslations("admin.orders.dialogs.dispatch");
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const id = useId();
  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={base.title}
      description={base.description}
      footer={
        <Footer
          form={`${id}-form`}
          confirmLabel={base.confirmLabel}
          pending={base.pending}
          onCancel={() => base.onOpenChange(false)}
        />
      }
    >
      <form
        id={`${id}-form`}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(courier, tracking);
        }}
      >
        <Field id={`${id}-courier`} label={t("courier")} error={base.fieldErrors.courierName}>
          {(control) => (
            <Input
              {...control}
              maxLength={80}
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
            />
          )}
        </Field>
        <Field id={`${id}-tracking`} label={t("tracking")} error={base.fieldErrors.trackingNumber}>
          {(control) => (
            <Input
              {...control}
              maxLength={80}
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
            />
          )}
        </Field>
        {base.error && <ErrorText>{base.error}</ErrorText>}
      </form>
    </Dialog>
  );
}

type AmountField = { name: string; label: string; initial: string };

/**
 * Rupee amounts (+ optional reason): the courier fee, or delivery fee + COD charge with a
 * reason. Amounts are typed in rupees; the server converts them to cents.
 */
export function AmountsDialog({
  fields,
  withReason,
  onSubmit,
  ...base
}: Base & {
  fields: AmountField[];
  withReason?: boolean;
  onSubmit: (values: Record<string, string>) => void;
}) {
  const t = useTranslations("admin.orders.dialogs");
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries([...fields.map((f) => [f.name, f.initial]), ["reason", ""]]),
  );
  const id = useId();
  const set = (name: string, value: string) => setValues((v) => ({ ...v, [name]: value }));
  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={base.title}
      description={base.description}
      footer={
        <Footer
          form={`${id}-form`}
          confirmLabel={base.confirmLabel}
          pending={base.pending}
          onCancel={() => base.onOpenChange(false)}
        />
      }
    >
      <form
        id={`${id}-form`}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(values);
        }}
      >
        {fields.map((f) => (
          <Field
            key={f.name}
            id={`${id}-${f.name}`}
            label={f.label}
            error={base.fieldErrors[f.name]}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="decimal"
                autoComplete="off"
                value={values[f.name] ?? ""}
                onChange={(e) => set(f.name, e.target.value)}
              />
            )}
          </Field>
        ))}
        {withReason && (
          <Field id={`${id}-reason`} label={t("reason")} error={base.fieldErrors.reason}>
            {(control) => (
              <textarea
                {...control}
                rows={2}
                maxLength={500}
                value={values.reason ?? ""}
                onChange={(e) => set("reason", e.target.value)}
                className={textAreaClass}
              />
            )}
          </Field>
        )}
        {base.error && <ErrorText>{base.error}</ErrorText>}
      </form>
    </Dialog>
  );
}

/** A yes/no confirmation (e.g. confirm a payment). */
export function ConfirmDialog({
  onConfirm,
  ...base
}: Omit<Base, "fieldErrors"> & { onConfirm: () => void }) {
  const id = useId();
  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={base.title}
      description={base.description}
      footer={
        <Footer
          form={`${id}-form`}
          confirmLabel={base.confirmLabel}
          pending={base.pending}
          onCancel={() => base.onOpenChange(false)}
        />
      }
    >
      <form
        id={`${id}-form`}
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        {base.error && <ErrorText>{base.error}</ErrorText>}
      </form>
    </Dialog>
  );
}
