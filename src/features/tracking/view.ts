import { z } from "zod";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

const cents = z.number().int();
const status = z.string() as z.ZodType<Enums["order_status"]>;

// `order_view` / `track_order` jsonb (S8.1/S8.2 migrations), in camelCase.
const viewSchema = z
  .object({
    code: z.string(),
    kind: z.enum(["shop", "quote", "reload"]),
    status,
    name: z.string(),
    placed_at: z.string(),
    expires_at: z.string().nullable(),
    fulfilment: z.enum(["pickup", "local_delivery", "courier"]).nullable(),
    payment_method: z.enum(["cod", "bank_transfer"]).nullable(),
    area_name: z.string().nullable(),
    subtotal_cents: cents,
    discount_cents: cents,
    delivery_fee_cents: cents,
    delivery_fee_pending: z.boolean(),
    cod_fee_cents: cents,
    total_cents: cents,
    courier_name: z.string().nullable(),
    tracking_number: z.string().nullable(),
    reload: z.object({ provider: z.string(), phone: z.string() }).nullable(),
    items: z.array(z.object({ name: z.string(), qty: z.number().int(), line_total_cents: cents })),
    quote: z
      .object({
        service_name: z.string(),
        design_title: z.string().nullable(),
        spec: z.record(z.string(), z.unknown()),
        status: z.string(),
        valid_until: z.string().nullable(),
        lines: z.array(z.object({ label: z.string(), amount_cents: cents })),
      })
      .nullable(),
    payment: z
      .object({
        status: z.enum(["pending", "slip_uploaded", "confirmed", "rejected", "refunded"]),
        reject_reason: z.string().nullable(),
      })
      .nullable(),
    events: z.array(z.object({ status, at: z.string() })),
    messages: z.array(z.object({ from_staff: z.boolean(), body: z.string(), at: z.string() })),
    can_cancel: z.boolean(),
    can_accept: z.boolean(),
    can_upload_slip: z.boolean(),
    cod_available: z.boolean(),
  })
  .transform((v) => ({
    code: v.code,
    kind: v.kind,
    status: v.status,
    placedAt: v.placed_at,
    expiresAt: v.expires_at,
    fulfilment: v.fulfilment,
    paymentMethod: v.payment_method,
    areaName: v.area_name,
    subtotalCents: v.subtotal_cents,
    discountCents: v.discount_cents,
    deliveryFeeCents: v.delivery_fee_cents,
    deliveryFeePending: v.delivery_fee_pending,
    codFeeCents: v.cod_fee_cents,
    totalCents: v.total_cents,
    courierName: v.courier_name,
    trackingNumber: v.tracking_number,
    reload: v.reload,
    items: v.items.map((i) => ({ name: i.name, qty: i.qty, lineTotalCents: i.line_total_cents })),
    quote: v.quote && {
      serviceName: v.quote.service_name,
      designTitle: v.quote.design_title,
      quantity: typeof v.quote.spec.quantity === "number" ? v.quote.spec.quantity : null,
      status: v.quote.status,
      validUntil: v.quote.valid_until,
      lines: v.quote.lines.map((l) => ({ label: l.label, amountCents: l.amount_cents })),
    },
    payment: v.payment && { status: v.payment.status, rejectReason: v.payment.reject_reason },
    events: v.events,
    messages: v.messages.map((m) => ({ fromStaff: m.from_staff, body: m.body, at: m.at })),
    canCancel: v.can_cancel,
    canAccept: v.can_accept,
    canUploadSlip: v.can_upload_slip,
    codAvailable: v.cod_available,
  }));

export type OrderView = z.output<typeof viewSchema>;
export type OrderStatus = Enums["order_status"];

/** Parses the RPC's jsonb; an unexpected shape throws. */
export function parseOrderView(value: unknown): OrderView {
  return viewSchema.parse(value);
}

/** Final states: nothing more will happen to the order. */
export const CLOSED_STATUSES: readonly OrderStatus[] = [
  "completed",
  "cancelled",
  "declined",
  "expired",
];
