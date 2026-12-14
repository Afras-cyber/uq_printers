import { z } from "zod";
import { fileIdSchema } from "@/features/uploads/schemas";
import { isLkMobile, normalizePhone } from "@/lib/phone";

// Error messages are keys under `validation` in messages/en.json.

/** Which request form a service page shows (Figma: quote, file, custom). */
export const requestVariants = ["quote", "file", "custom"] as const;
export type RequestVariant = (typeof requestVariants)[number];

const name = z.string().trim().min(2, "nameRequired").max(80, "nameTooLong");
const phone = z
  .string()
  .trim()
  .min(1, "phoneRequired")
  .transform((value, ctx) => {
    const e164 = normalizePhone(value);
    if (!e164) {
      ctx.addIssue({ code: "custom", message: "phoneInvalid" });
      return z.NEVER;
    }
    return e164;
  });
const quantity = z
  .string()
  .trim()
  .min(1, "quantityRequired")
  .regex(/^\d+$/, "quantityInvalid")
  .transform(Number)
  .pipe(z.number().int().min(1, "quantityInvalid").max(10_000, "quantityInvalid"));
const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "dateInvalid")
  .transform((v) => v || undefined)
  .optional();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .transform((v) => v || undefined)
    .optional();

/**
 * The visible quote form (react-hook-form). Fields not shown for a variant stay empty and are
 * checked by `requireVariantFields`.
 */
const requestFields = {
  variant: z.enum(requestVariants),
  name,
  phone,
  quantity,
  date: optionalDate,
  notes: optionalText(1000),
  /** "What do you need printed?" (other printing). */
  description: optionalText(300),
  /** Photocopy paper size. */
  paperSize: z.enum(["a4", "a3"]).optional(),
};

type VariantFields = { variant: RequestVariant; description?: string; paperSize?: string };

function requireVariantFields(value: VariantFields, ctx: z.RefinementCtx) {
  if (value.variant === "custom" && !value.description) {
    ctx.addIssue({ code: "custom", path: ["description"], message: "descriptionRequired" });
  }
  if (value.variant === "file" && !value.paperSize) {
    ctx.addIssue({ code: "custom", path: ["paperSize"], message: "paperSizeRequired" });
  }
}

export const quoteFormSchema = z.object(requestFields).superRefine(requireVariantFields);

const uploadedFile = z.object({ fileId: fileIdSchema, name: z.string().trim().max(200) });

/** `submitQuoteRequest` input: the form plus service, picker options, files and anti-abuse. */
export const submitQuoteRequestSchema = z
  .object({
    ...requestFields,
    serviceSlug: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .max(60),
    /** Picker choices from the URL (`size`, `paper`…); the server keeps only known keys. */
    options: z.record(z.string(), z.string().regex(/^[a-z0-9-]{1,40}$/)).default({}),
    designSlug: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .max(120)
      .optional(),
    files: z.array(uploadedFile).max(5).default([]),
    idempotencyKey: z.string().min(8).max(100),
    turnstileToken: z.string().min(1, "botCheck").max(2048),
    company: z.string().max(0).optional(),
  })
  .superRefine((value, ctx) => {
    requireVariantFields(value, ctx);
    // Photocopy is "send your file": there is nothing to print without one.
    if (value.variant === "file" && value.files.length === 0) {
      ctx.addIssue({ code: "custom", path: ["files"], message: "fileRequired" });
    }
  });

/** Mobile reload form: whose name, which number; network and amount come from the pickers. */
export const reloadFormSchema = z.object({
  name,
  reloadPhone: z
    .string()
    .trim()
    .min(1, "phoneRequired")
    .transform((value, ctx) => {
      const e164 = normalizePhone(value);
      if (!e164 || !isLkMobile(e164)) {
        ctx.addIssue({ code: "custom", message: "mobileInvalid" });
        return z.NEVER;
      }
      return e164;
    }),
  /** Whole rupees, only when "Other" is picked. */
  customAmount: z.string().trim().optional(),
});

export const submitReloadOrderSchema = z.object({
  name,
  reloadPhone: reloadFormSchema.shape.reloadPhone,
  provider: z.string().regex(/^[a-z0-9-]{1,30}$/),
  amountCents: z.number().int().positive(),
  idempotencyKey: z.string().min(8).max(100),
  turnstileToken: z.string().min(1, "botCheck").max(2048),
  company: z.string().max(0).optional(),
});

export type QuoteFormInput = z.input<typeof quoteFormSchema>;
export type QuoteFormValues = z.output<typeof quoteFormSchema>;
export type ReloadFormInput = z.input<typeof reloadFormSchema>;
export type ReloadFormValues = z.output<typeof reloadFormSchema>;

/** "1,500" / "1500" → 150000 cents; null when it is not whole rupees. */
export function rupeesToCents(input: string): number | null {
  const digits = input.replaceAll(",", "").trim();
  return /^\d{1,7}$/.test(digits) ? Number(digits) * 100 : null;
}
