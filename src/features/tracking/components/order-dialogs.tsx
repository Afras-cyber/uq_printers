"use client";

import { Banknote, CircleAlert, Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { OptionCard } from "@/features/checkout/components/option-card";
import type { ActionResult } from "@/lib/action";

type Result = ActionResult<{ code: string; status: string }>;

function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Runs an order action, keeps the dialog open with the error if it fails. */
function useRun(onDone: (result: Extract<Result, { ok: true }>) => void) {
  const tRoot = useTranslations();
  const tv = useTranslations("validation");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<Result>) => {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (res.ok) onDone(res);
      else {
        const field = Object.values(res.fieldErrors ?? {})[0]?.[0];
        setError(field && tv.has(field) ? tv(field) : tRoot(res.message));
      }
    });
  };
  return { pending, error, run };
}

type DialogBase = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (result: Extract<Result, { ok: true }>) => void;
};

/** "Accept quote & pay": choose how to pay (COD only where §8.4 allows it). */
export function AcceptQuoteDialog({
  codAvailable,
  submit,
  ...base
}: DialogBase & {
  codAvailable: boolean;
  submit: (method: "cod" | "bank_transfer") => Promise<Result>;
}) {
  const t = useTranslations("tracking.accept");
  const tp = useTranslations("checkout.payment");
  const [method, setMethod] = useState<"cod" | "bank_transfer">(
    codAvailable ? "cod" : "bank_transfer",
  );
  const { pending, error, run } = useRun(base.onDone);
  const name = useId();

  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={t("title")}
      description={t("description")}
      footer={
        <Button block disabled={pending} onClick={() => run(() => submit(method))}>
          {pending ? t("working") : t("confirm")}
        </Button>
      }
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">{tp("heading")}</legend>
        <OptionCard
          id={`${name}-cod`}
          name={name}
          value="cod"
          icon={<Banknote />}
          title={tp("cod")}
          description={codAvailable ? tp("codBody") : tp("codUnavailable")}
          disabled={!codAvailable}
          checked={method === "cod"}
          onChange={() => setMethod("cod")}
        />
        <OptionCard
          id={`${name}-bank`}
          name={name}
          value="bank_transfer"
          icon={<Landmark />}
          title={tp("bank")}
          description={tp("bankBody")}
          checked={method === "bank_transfer"}
          onChange={() => setMethod("bank_transfer")}
        />
      </fieldset>
      {error && <ErrorText>{error}</ErrorText>}
    </Dialog>
  );
}

/** "Ask for changes": a message to the shop on this order. */
export function AskChangesDialog({
  submit,
  ...base
}: DialogBase & { submit: (body: string) => Promise<Result> }) {
  const t = useTranslations("tracking.changes");
  const [body, setBody] = useState("");
  const { pending, error, run } = useRun((res) => {
    setBody("");
    base.onDone(res);
  });
  const id = useId();

  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={t("title")}
      description={t("description")}
      footer={
        <Button
          block
          disabled={pending || body.trim() === ""}
          onClick={() => run(() => submit(body))}
        >
          {pending ? t("sending") : t("send")}
        </Button>
      }
    >
      <label htmlFor={id} className="text-body-lg font-medium">
        {t("label")}
      </label>
      <textarea
        id={id}
        value={body}
        maxLength={1000}
        rows={5}
        onChange={(e) => setBody(e.target.value)}
        placeholder={t("placeholder")}
        className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-body-lg text-text-primary placeholder:text-text-secondary"
      />
      {error && <ErrorText>{error}</ErrorText>}
    </Dialog>
  );
}

/** Decline / cancel confirmation, with an optional reason for cancelling. */
export function ConfirmDialog({
  kind,
  submit,
  ...base
}: DialogBase & { kind: "decline" | "cancel"; submit: (reason?: string) => Promise<Result> }) {
  const t = useTranslations(`tracking.${kind}`);
  const [reason, setReason] = useState("");
  const { pending, error, run } = useRun(base.onDone);
  const id = useId();

  return (
    <Dialog
      open={base.open}
      onOpenChange={base.onOpenChange}
      title={t("title")}
      description={t("description")}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" block onClick={() => base.onOpenChange(false)}>
            {t("keep")}
          </Button>
          <Button
            variant="danger"
            block
            disabled={pending}
            onClick={() => run(() => submit(reason))}
          >
            {pending ? t("working") : t("confirm")}
          </Button>
        </div>
      }
    >
      {kind === "cancel" && (
        <>
          <label htmlFor={id} className="text-body-lg font-medium">
            {t("reason")}
          </label>
          <input
            id={id}
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-body-lg text-text-primary"
          />
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Dialog>
  );
}
