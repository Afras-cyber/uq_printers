"use client";

import { Plus, Send, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { sendQuote } from "@/features/admin/orders/actions";
import { ErrorText } from "@/features/admin/orders/components/order-dialogs";
import { useOrderAction } from "@/features/admin/orders/components/use-order-action";
import { formatLKR, parseRupeesToCents } from "@/lib/money";
import { MAX_LINE_LABEL, MAX_QUOTE_LINES, shopDatePlus, validUntilRange } from "../quote-form";

type Line = { key: number; label: string; amount: string };

const rupees = (cents: number) =>
  cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);

type Props = {
  orderId: string;
  code: string;
  /** quote_ready: the quote was sent; sending again revises it or extends its validity. */
  sent: boolean;
  fulfilment: "pickup" | "local_delivery" | "courier" | null;
  lines: { label: string; amount_cents: number }[];
  validDays: number;
  deliveryFeeCents: number | null;
};

/**
 * Price lines, validity date and delivery fee for a quote request, sent with send_quote
 * (Plan §8.3). Resending with a later date is how staff extend a quote.
 */
export function QuoteBuilder({
  orderId,
  code,
  sent,
  fulfilment,
  lines: initial,
  validDays,
  deliveryFeeCents,
}: Props) {
  const t = useTranslations("admin.quotes.builder");
  const id = useId();
  const { pending, error, fieldErrors, run } = useOrderAction();
  const [lines, setLines] = useState<Line[]>(() =>
    initial.length > 0
      ? initial.map((l, key) => ({ key, label: l.label, amount: rupees(l.amount_cents) }))
      : [{ key: 0, label: "", amount: "" }],
  );
  const [nextKey, setNextKey] = useState(lines.length);
  const [validUntil, setValidUntil] = useState(() => shopDatePlus(validDays));
  const [fee, setFee] = useState(
    deliveryFeeCents !== null && fulfilment !== "pickup" ? rupees(deliveryFeeCents) : "",
  );
  const range = validUntilRange();
  const subtotal = lines.reduce((sum, l) => sum + (parseRupeesToCents(l.amount) ?? 0), 0);

  const update = (key: number, patch: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <form
      className="flex flex-col gap-4"
      aria-label={t("title", { code })}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            sendQuote({
              orderId,
              lines: lines.map(({ label, amount }) => ({ label, amount })),
              validUntil,
              deliveryFee: fulfilment === "pickup" ? undefined : fee,
            }),
          sent ? t("updated", { code }) : t("sent", { code }),
        );
      }}
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-body-lg font-medium text-text-primary">{t("lines")}</legend>
        <ol className="flex flex-col gap-3">
          {lines.map((line, index) => (
            <li
              key={line.key}
              className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-end gap-2"
            >
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-small font-medium text-text-secondary">
                  {t("lineLabel", { n: index + 1 })}
                </span>
                <Input
                  value={line.label}
                  maxLength={MAX_LINE_LABEL}
                  placeholder={t("labelPlaceholder")}
                  onChange={(e) => update(line.key, { label: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-small font-medium text-text-secondary">
                  {t("amount", { n: index + 1 })}
                </span>
                <Input
                  value={line.amount}
                  inputMode="decimal"
                  className="text-right tabular-nums"
                  onChange={(e) => update(line.key, { amount: e.target.value })}
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("remove", { n: index + 1 })}
                disabled={lines.length === 1}
                onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        {fieldErrors.lines && <ErrorText>{fieldErrors.lines}</ErrorText>}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={lines.length >= MAX_QUOTE_LINES}
          onClick={() => {
            setLines((all) => [...all, { key: nextKey, label: "", amount: "" }]);
            setNextKey((k) => k + 1);
          }}
        >
          <Plus aria-hidden="true" />
          {t("addLine")}
        </Button>
        <p className="flex justify-between border-t border-border pt-3 text-body-lg font-semibold">
          <span>{t("subtotal")}</span>
          <span className="tabular-nums" aria-live="polite">
            {formatLKR(subtotal)}
          </span>
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={`${id}-valid`}
          label={t("validUntil")}
          hint={sent ? t("extendHint") : undefined}
          error={fieldErrors.validUntil}
        >
          {(control) => (
            <Input
              {...control}
              type="date"
              min={range.min}
              max={range.max}
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          )}
        </Field>
        {fulfilment !== "pickup" && fulfilment !== null && (
          <Field
            id={`${id}-fee`}
            label={t("deliveryFee")}
            hint={fulfilment === "courier" ? t("courierHint") : t("localHint")}
            error={fieldErrors.deliveryFee}
          >
            {(control) => (
              <Input
                {...control}
                value={fee}
                inputMode="decimal"
                onChange={(e) => setFee(e.target.value)}
              />
            )}
          </Field>
        )}
      </div>

      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending} className="self-stretch sm:self-start">
        <Send aria-hidden="true" />
        {pending ? t("sending") : sent ? t("resend") : t("send")}
      </Button>
    </form>
  );
}
