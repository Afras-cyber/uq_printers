import { z } from "zod";
import { shopDateKey } from "@/lib/dates";
import { parseRupeesToCents } from "@/lib/money";

// Same caps as send_quote (S10.1): 1–30 lines, label ≤ 120, each line and the subtotal
// ≤ Rs. 1,000,000, valid for at most 90 days, delivery fee ≤ Rs. 100,000.
export const MAX_QUOTE_LINES = 30;
export const MAX_LINE_LABEL = 120;
const MAX_LINE_CENTS = 100_000_000;
const MAX_FEE_CENTS = 10_000_000;
export const MAX_VALID_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Colombo calendar date `days` after today ("2026-12-22"). */
export function shopDatePlus(days: number, now: Date = new Date()) {
  return shopDateKey(new Date(now.getTime() + days * DAY_MS));
}

/** A quote is valid to the end of the chosen Colombo day (Sri Lanka has no DST). */
export function endOfShopDay(date: string) {
  return `${date}T23:59:59+05:30`;
}

/** Tomorrow … today + 90 days, as Colombo dates. */
export function validUntilRange(now: Date = new Date()) {
  return { min: shopDatePlus(1, now), max: shopDatePlus(MAX_VALID_DAYS, now) };
}

function cents(max: number, value: string, ctx: z.RefinementCtx) {
  const parsed = parseRupeesToCents(value);
  if (parsed === null || parsed > max) {
    ctx.addIssue({ code: "custom", message: "feeInvalid" });
    return z.NEVER;
  }
  return parsed;
}

export const quoteLineSchema = z.object({
  label: z.string().trim().min(1, "quoteLineLabel").max(MAX_LINE_LABEL, "tooLong"),
  amount: z
    .string()
    .trim()
    .min(1, "amountRequired")
    .transform((v, ctx) => cents(MAX_LINE_CENTS, v, ctx)),
});

/** Builds the schema with a clock so the date range is testable. */
export function sendQuoteSchemaAt(now: () => Date) {
  return z
    .object({
      orderId: z.uuid(),
      lines: z.array(quoteLineSchema).min(1, "quoteLines").max(MAX_QUOTE_LINES, "quoteLines"),
      validUntil: z.string().trim().regex(DATE, "dateInvalid"),
      deliveryFee: z
        .string()
        .trim()
        .optional()
        .transform((v, ctx) => (v ? cents(MAX_FEE_CENTS, v, ctx) : undefined)),
    })
    .superRefine((value, ctx) => {
      const { min, max } = validUntilRange(now());
      if (value.validUntil < min || value.validUntil > max) {
        ctx.addIssue({ code: "custom", path: ["validUntil"], message: "quoteDate" });
      }
      const subtotal = value.lines.reduce((sum, line) => sum + line.amount, 0);
      if (value.lines.length > 0 && (subtotal <= 0 || subtotal > MAX_LINE_CENTS)) {
        ctx.addIssue({ code: "custom", path: ["lines"], message: "quoteTotal" });
      }
    });
}

export const sendQuoteSchema = sendQuoteSchemaAt(() => new Date());
export type SendQuoteInput = z.input<typeof sendQuoteSchema>;
