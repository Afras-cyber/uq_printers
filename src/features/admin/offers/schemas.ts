import { z } from "zod";
import { formatInShopTime } from "@/lib/dates";
import { parseRupeesToCents } from "@/lib/money";
import { MAX_TARGETS, needsRef, type TargetDraft } from "./scope";

// Same limits as save_offer and the offers / coupons table checks (S1.2, S11.2).
export const MAX_TITLE = 120;
export const MAX_BANNER = 120;
const MAX_CENTS = 100_000_000; // Rs. 1,000,000
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const COUPON_CODE = /^[A-Z0-9_-]{3,32}$/;

/** A `datetime-local` value is read as Colombo time (Sri Lanka has no DST). */
export const fromShopLocal = (value: string) => `${value}:00+05:30`;
export const toShopLocal = (iso: string) => formatInShopTime(iso, "yyyy-MM-dd'T'HH:mm");

const optionalCents = (message: string) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (!value) return null;
      const cents = parseRupeesToCents(value);
      if (cents === null || cents <= 0 || cents > MAX_CENTS) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return cents;
    });

const optionalCount = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const count = Number(value);
    if (!Number.isInteger(count) || count < 1 || count > 1_000_000) {
      ctx.addIssue({ code: "custom", message: "countInvalid" });
      return z.NEVER;
    }
    return count;
  });

const targetSchema = z.object({
  type: z.enum([
    "all",
    "all_services",
    "all_products",
    "service",
    "product_kind",
    "category",
    "product",
    "design",
  ]),
  ref: z.string().nullable(),
  isExclusion: z.boolean(),
});

/** The editor's values, all strings as typed. Message strings are keys under admin.offers.errors. */
export const offerFormSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(1, "titleRequired").max(MAX_TITLE, "tooLong"),
    kind: z.enum(["percent", "fixed", "free_delivery"]),
    percent: z.string().trim(),
    amount: z.string().trim(),
    startsAt: z.string().regex(LOCAL_DATETIME, "dateInvalid"),
    endsAt: z.string().refine((value) => value === "" || LOCAL_DATETIME.test(value), "dateInvalid"),
    minSubtotal: optionalCents("amountInvalid"),
    maxDiscount: optionalCents("amountInvalid"),
    showBanner: z.boolean(),
    bannerText: z.string().trim().max(MAX_BANNER, "tooLong"),
    autoApply: z.boolean(),
    couponCode: z.string().trim().toUpperCase(),
    maxUses: optionalCount,
    perPhoneLimit: optionalCount,
    stackable: z.boolean(),
    isActive: z.boolean(),
    targets: z.array(targetSchema).max(MAX_TARGETS, "tooManyTargets"),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (values.kind === "percent") {
      const percent = Number(values.percent);
      if (!Number.isInteger(percent) || percent < 1 || percent > 100)
        issue("percent", "percentInvalid");
    }
    if (values.kind === "fixed") {
      const cents = parseRupeesToCents(values.amount);
      if (cents === null || cents <= 0 || cents > MAX_CENTS) issue("amount", "amountInvalid");
    }
    if (values.kind !== "percent" && values.maxDiscount !== null)
      issue("maxDiscount", "capPercentOnly");
    if (values.endsAt && values.endsAt <= values.startsAt) issue("endsAt", "endBeforeStart");
    if (values.showBanner && !values.bannerText) issue("bannerText", "bannerRequired");
    if (!values.autoApply && !COUPON_CODE.test(values.couponCode))
      issue("couponCode", "codeInvalid");
    if (!values.targets.some((target) => !target.isExclusion)) issue("targets", "targetsRequired");
    if (values.targets.some((target) => needsRef(target.type) && !target.ref))
      issue("targets", "targetIncomplete");
    if (values.targets.some((target) => target.isExclusion && target.type === "all")) {
      issue("targets", "excludeEverything");
    }
  });

export type OfferFormValues = z.input<typeof offerFormSchema>;
export type OfferFormOutput = z.output<typeof offerFormSchema>;

/** Arguments for public.save_offer. */
export function toSaveOfferArgs(values: OfferFormOutput) {
  const value =
    values.kind === "percent"
      ? Number(values.percent)
      : values.kind === "fixed"
        ? (parseRupeesToCents(values.amount) ?? 0)
        : 0;
  const unique = new Map<string, TargetDraft>();
  for (const target of values.targets) {
    const ref = needsRef(target.type) ? target.ref : null;
    unique.set(`${target.type}|${ref}|${target.isExclusion}`, { ...target, ref });
  }
  return {
    p_id: values.id ?? null,
    p_offer: {
      title: values.title,
      kind: values.kind,
      value,
      starts_at: fromShopLocal(values.startsAt),
      ends_at: values.endsAt ? fromShopLocal(values.endsAt) : null,
      show_banner: values.showBanner,
      banner_text: values.bannerText || null,
      min_subtotal_cents: values.minSubtotal,
      max_discount_cents: values.kind === "percent" ? values.maxDiscount : null,
      stackable_with_free_delivery: values.stackable,
      auto_apply: values.autoApply,
      is_active: values.isActive,
    },
    p_targets: [...unique.values()].map((target) => ({
      target_type: target.type,
      target_ref: target.ref,
      is_exclusion: target.isExclusion,
    })),
    p_coupon: values.autoApply
      ? null
      : {
          code: values.couponCode,
          max_uses: values.maxUses,
          per_phone_limit: values.perPhoneLimit,
        },
  };
}

export const offerIdSchema = z.object({ offerId: z.uuid() });
export const offerActiveSchema = z.object({ offerId: z.uuid(), isActive: z.boolean() });
