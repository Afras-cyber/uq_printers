import { z } from "zod";
import { normalizePhone } from "@/lib/phone";
import { CUSTOMER_SORTS, SEGMENTS } from "./filters";

// Error messages are keys under `validation` in messages/en.json.
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 24;

const customerId = z.uuid();

/**
 * Free tags (§6.1: `vip`, `school`, `church`, `wholesale`): lower case, letters, digits and
 * dashes; spaces become dashes; duplicates dropped; at most 10 of up to 24 characters.
 */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function normalizeTags(raw: readonly string[]): string[] {
  return [...new Set(raw.map(normalizeTag).filter(Boolean))];
}

export const tagsSchema = z.object({
  customerId,
  tags: z
    .array(z.string().max(60, "tagInvalid"))
    .max(MAX_TAGS * 2, "tagsTooMany")
    .transform(normalizeTags)
    .pipe(z.array(z.string().max(MAX_TAG_LENGTH, "tagInvalid")).max(MAX_TAGS, "tagsTooMany")),
});

export const noteSchema = z.object({
  customerId,
  body: z.string().trim().min(1, "messageRequired").max(2000, "tooLong"),
});

export const blockSchema = z
  .object({
    customerId,
    blocked: z.boolean(),
    reason: z.string().trim().max(500, "tooLong").optional(),
  })
  .superRefine((value, ctx) => {
    if (value.blocked && !value.reason) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "reasonRequired" });
    }
  });

/** A typed phone number → E.164, or the field error key. */
const phoneField = z
  .string()
  .trim()
  .min(1, "phoneRequired")
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "phoneInvalid" });
      return z.NEVER;
    }
    return phone;
  });

/** Second number for WhatsApp; empty clears it (then the main phone is used). */
export const whatsappSchema = z.object({
  customerId,
  phone: z.union([z.literal("").transform(() => null), phoneField]),
});

/** Merge another record (found by its phone number) into this one. */
export const mergeLookupSchema = z.object({ customerId, phone: phoneField });
export const mergeSchema = z.object({ customerId, mergeId: z.uuid() });

export const customerIdSchema = z.object({ customerId });

export const exportSchema = z.object({
  q: z.string().max(80).default(""),
  segment: z.enum(SEGMENTS).default("all"),
  sort: z.enum(CUSTOMER_SORTS).default("last"),
});
