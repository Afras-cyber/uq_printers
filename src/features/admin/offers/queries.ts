import "server-only";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import type { ScopeCatalog, TargetDraft } from "./scope";
import { couponStats } from "./status";

// Staff session + RLS (staff read every offer, coupon and redemption; §11.3).

const OFFER_COLUMNS =
  "*, offer_targets(target_type, target_ref, is_exclusion), coupons(id, code, max_uses, used_count, per_phone_limit, is_active, created_at)";

export async function listAdminOffers() {
  const supabase = await createClient();
  const { data: offers, error } = await supabase
    .from("offers")
    .select(OFFER_COLUMNS)
    .order("starts_at", { ascending: false });
  if (error) throw new QueryError("listAdminOffers", error);

  const couponIds = offers.flatMap((offer) => offer.coupons.map((coupon) => coupon.id));
  const [redemptions, orders] = couponIds.length
    ? await Promise.all([
        supabase.from("coupon_redemptions").select("coupon_id, phone").in("coupon_id", couponIds),
        supabase
          .from("orders")
          .select("coupon_id, discount_cents, status")
          .in("coupon_id", couponIds),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];
  if (redemptions.error) throw new QueryError("listAdminOffers.redemptions", redemptions.error);
  if (orders.error) throw new QueryError("listAdminOffers.orders", orders.error);

  return offers.map((offer) => ({
    ...offer,
    coupons: offer.coupons.map((coupon) => ({
      ...coupon,
      stats: couponStats(coupon.id, redemptions.data ?? [], orders.data ?? []),
    })),
  }));
}
export type AdminOffer = Awaited<ReturnType<typeof listAdminOffers>>[number];

export async function getAdminOffer(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("offers")
    .select(OFFER_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new QueryError("getAdminOffer", error);
  if (!data) return null;
  const targets: TargetDraft[] = data.offer_targets.map((target) => ({
    type: target.target_type,
    ref: target.target_ref,
    isExclusion: target.is_exclusion,
  }));
  // The admin edits the offer's first coupon (save_offer keeps one per offer).
  const coupon =
    [...data.coupons].sort((a, b) => a.created_at.localeCompare(b.created_at))[0] ?? null;
  return { ...data, targets, coupon };
}
export type EditableOffer = NonNullable<Awaited<ReturnType<typeof getAdminOffer>>>;

/** Everything an offer can target, for the pickers and the live match preview. */
export async function getScopeCatalog(): Promise<ScopeCatalog> {
  const supabase = await createClient();
  const [products, categories, services, designs] = await Promise.all([
    supabase.from("products").select("id, name, kind, category_id, is_published").order("name"),
    supabase.from("categories").select("id, name, parent_id").order("sort").order("name"),
    supabase.from("services").select("slug, name").eq("is_active", true).order("sort"),
    supabase.from("gallery_designs").select("id, title, service_slug, is_published").order("title"),
  ]);
  for (const [name, result] of Object.entries({ products, categories, services, designs })) {
    if (result.error) throw new QueryError(`getScopeCatalog.${name}`, result.error);
  }
  return {
    products: (products.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      categoryId: row.category_id,
      isPublished: row.is_published,
    })),
    categories: (categories.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parent_id,
    })),
    services: services.data ?? [],
    designs: (designs.data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      serviceSlug: row.service_slug,
      isPublished: row.is_published,
    })),
  };
}
