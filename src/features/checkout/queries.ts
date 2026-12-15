import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/lib/cache-tags";
import { QueryError } from "@/lib/query-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import type { ConfirmedOrder, DeliveryArea } from "./types";

/** Active delivery areas in admin order (checkout options; public read). */
export async function getDeliveryAreas(): Promise<DeliveryArea[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.shopInfo);

  const { data, error } = await createPublicClient()
    .from("delivery_areas")
    .select("id, name, local_delivery, cod_allowed, fee_cents")
    .eq("is_active", true)
    .order("sort");
  if (error) throw new QueryError("getDeliveryAreas", error);
  return data.map((a) => ({
    id: a.id,
    name: a.name,
    localDelivery: a.local_delivery,
    codAllowed: a.cod_allowed,
    feeCents: a.fee_cents,
  }));
}

/**
 * The confirmation view of a shop order. Service-role read: call it only after
 * `hasOrderAccess(code)` (the signed `up_order_{code}` cookie). Selects only what the
 * customer already entered or was shown; never notes, address or staff fields.
 */
export async function getConfirmedOrder(code: string): Promise<ConfirmedOrder | null> {
  const { data, error } = await createAdminClient()
    .from("orders")
    .select(
      "code, status, fulfilment, payment_method, phone, subtotal_cents, discount_cents, delivery_fee_cents, delivery_fee_pending, cod_fee_cents, total_cents, delivery_areas (name), order_items (name, qty, line_total_cents, created_at)",
    )
    .eq("code", code)
    .eq("kind", "shop")
    .maybeSingle();
  if (error) throw new QueryError("getConfirmedOrder", error);
  if (!data || !data.fulfilment || !data.payment_method) return null;

  return {
    code: data.code,
    status: data.status,
    fulfilment: data.fulfilment,
    paymentMethod: data.payment_method,
    phone: data.phone,
    areaName: data.delivery_areas?.name ?? null,
    items: data.order_items.map((i) => ({
      name: i.name,
      qty: i.qty,
      lineTotalCents: i.line_total_cents,
    })),
    subtotalCents: data.subtotal_cents,
    discountCents: data.discount_cents,
    deliveryFeeCents: data.delivery_fee_cents,
    deliveryFeePending: data.delivery_fee_pending,
    codFeeCents: data.cod_fee_cents,
    totalCents: data.total_cents,
  };
}
