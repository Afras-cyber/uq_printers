import { z } from "zod";
import { formatInShopTime } from "@/lib/dates";
import { parseRupeesToCents } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";

// Forms hold strings as typed; the schemas turn them into column values. The same schema runs in
// the browser and in the server action. Messages are keys under admin.settings.errors.
const MAX_CENTS = 100_000_000; // Rs. 1,000,000
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const text = (max: number) => z.string().trim().max(max, "tooLong");
const requiredText = (max: number) => text(max).min(1, "required");
const optionalText = (max: number) => text(max).transform((value) => value || null);

/** A rupee amount from 0 up. */
const cents = z.string().transform((value, ctx) => {
  const amount = parseRupeesToCents(value);
  if (amount === null || amount > MAX_CENTS) {
    ctx.addIssue({ code: "custom", message: "amountInvalid" });
    return z.NEVER;
  }
  return amount;
});
const optionalCents = z.union([z.literal("").transform(() => null), cents]);

const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,4}$/, "numberInvalid")
    .transform(Number)
    .refine((value) => value >= min && value <= max, "numberInvalid");

const optionalPhone = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "phoneInvalid" });
      return z.NEVER;
    }
    return phone;
  });

/** A `datetime-local` value is Colombo time (no DST there). */
const optionalShopTime = z
  .string()
  .refine((value) => value === "" || LOCAL_DATETIME.test(value), "dateInvalid")
  .transform((value) => (value ? `${value}:00+05:30` : null));
export const toShopLocal = (iso: string) => formatInShopTime(iso, "yyyy-MM-dd'T'HH:mm");

// --- Opening hours --------------------------------------------------------------------------
export const daySchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    isClosed: z.boolean(),
    opens: z.string(),
    closes: z.string(),
  })
  .superRefine((day, ctx) => {
    if (day.isClosed) return;
    if (!TIME.test(day.opens) || !TIME.test(day.closes)) {
      ctx.addIssue({ code: "custom", message: "timeRequired" });
    } else if (day.opens >= day.closes) {
      ctx.addIssue({ code: "custom", message: "closeBeforeOpen" });
    }
  });
export type DayValues = z.input<typeof daySchema>;

/** Only the days that changed are sent, so two people editing different days do not collide. */
export const hoursSchema = z.object({
  days: z
    .array(daySchema)
    .min(1)
    .max(7)
    .refine((days) => new Set(days.map((day) => day.weekday)).size === days.length),
});

export const emergencySchema = z.object({ closed: z.boolean(), message: optionalText(200) });
export type EmergencyValues = z.input<typeof emergencySchema>;

// --- Closures -------------------------------------------------------------------------------
export const CLOSURE_KINDS = ["poya", "holiday", "other"] as const;
export const closureSchema = z.object({
  date: z.iso.date("dateInvalid"),
  kind: z.enum(CLOSURE_KINDS),
  reason: requiredText(80),
});
export type ClosureValues = z.input<typeof closureSchema>;
export const rowIdSchema = z.object({ id: z.uuid() });

// --- Delivery -------------------------------------------------------------------------------
export const codFeeSchema = z
  .object({
    enabled: z.boolean(),
    amount: cents,
    waiveAbove: optionalCents,
    waivedWithFreeDelivery: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.enabled && values.amount === 0) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "amountPositive" });
    }
    if (values.waiveAbove === 0) {
      ctx.addIssue({ code: "custom", path: ["waiveAbove"], message: "amountPositive" });
    }
  });
export type CodFeeValues = z.input<typeof codFeeSchema>;

export const freeDeliverySchema = z
  .object({
    enabled: z.boolean(),
    minSubtotal: optionalCents,
    startsAt: optionalShopTime,
    endsAt: optionalShopTime,
    localDelivery: z.boolean(),
    courier: z.boolean(),
    banner: optionalText(120),
  })
  .superRefine((values, ctx) => {
    if (values.startsAt && values.endsAt && values.endsAt <= values.startsAt) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "endBeforeStart" });
    }
    if (!values.localDelivery && !values.courier) {
      ctx.addIssue({ code: "custom", path: ["localDelivery"], message: "fulfilmentRequired" });
    }
  });
export type FreeDeliveryValues = z.input<typeof freeDeliverySchema>;

export const courierHintSchema = z.object({ hint: optionalText(80) });
export type CourierHintValues = z.input<typeof courierHintSchema>;

export const areaSchema = z
  .object({
    id: z.uuid().optional(),
    name: requiredText(80),
    localDelivery: z.boolean(),
    codAllowed: z.boolean(),
    fee: cents,
    /** Empty = the shop-wide COD charge. */
    codFee: optionalCents,
    freeDeliveryEligible: z.boolean(),
    sort: wholeNumber(0, 999),
    isActive: z.boolean(),
  })
  // COD needs our own rider (table check); a courier area has no fixed or COD fee.
  .transform((area) =>
    area.localDelivery ? area : { ...area, codAllowed: false, fee: 0, codFee: null },
  );
export type AreaValues = z.input<typeof areaSchema>;

// --- Shop info and bank details (owner) -----------------------------------------------------
const wholeRupees = cents.refine((value) => value > 0 && value % 100 === 0, "wholeRupees");

export const shopInfoSchema = z
  .object({
    name: requiredText(80),
    phone: optionalPhone,
    whatsapp: optionalPhone,
    email: z.union([z.literal("").transform(() => null), z.email("emailInvalid").max(254)]),
    address: optionalText(200),
    reloadMin: wholeRupees,
    reloadMax: wholeRupees,
    quoteValidDays: wholeNumber(1, 90),
    unpaidExpiryDays: wholeNumber(1, 30),
    retentionYears: wholeNumber(1, 10),
  })
  .superRefine((values, ctx) => {
    if (values.reloadMax < values.reloadMin) {
      ctx.addIssue({ code: "custom", path: ["reloadMax"], message: "maxBelowMin" });
    }
  });
export type ShopInfoValues = z.input<typeof shopInfoSchema>;

export const bankSchema = z.object({
  bankName: requiredText(80),
  branch: optionalText(80),
  accountName: requiredText(120),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d[\d -]{4,28}\d$/, "accountInvalid"),
});
export type BankValues = z.input<typeof bankSchema>;
