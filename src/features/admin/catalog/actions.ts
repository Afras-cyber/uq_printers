"use server";

import { revalidateTag, updateTag } from "next/cache";
import { getActionStaff } from "@/features/admin/auth/session";
import { recordAudit } from "@/features/admin/auth/audit";
import { createAction, fail, ok } from "@/lib/action";
import { cacheTags, productTag, designTag } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import {
  bulkPriceSchema,
  categorySchema,
  galleryDesignSchema,
  productSchema,
  productImportSchema,
  stockAdjustmentSchema,
} from "./schemas";

async function managerClient() {
  const staff = await getActionStaff("manager");
  if (!staff) return null;
  return { staff, supabase: await createClient() };
}

const runSaveProduct = createAction(productSchema, async (input) => {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase, staff } = context;
  const values = {
    slug: input.slug,
    name: input.name,
    description: input.description || null,
    category_id: input.categoryId,
    kind: input.kind,
    price_cents: Math.round(input.priceRupees * 100),
    compare_at_cents: input.compareAtRupees == null ? null : Math.round(input.compareAtRupees * 100),
    stock_qty: input.stockQty,
    low_stock_at: input.lowStockAt,
    is_published: input.isPublished,
    grade: input.kind === "past_paper" ? input.grade : null,
    medium: input.kind === "past_paper" ? input.medium : null,
    subject: input.kind === "past_paper" ? input.subject : null,
    year: input.kind === "past_paper" ? input.year : null,
  };
  const query = input.id
    ? supabase.from("products").update(values).eq("id", input.id).select("id").single()
    : supabase.from("products").insert(values).select("id").single();
  const { data, error } = await query;
  if (error) throw error;
  await recordAudit(staff, { action: input.id ? "catalogue.product.update" : "catalogue.product.create", table: "products", rowId: data.id });
  updateTag(cacheTags.catalog);
  revalidateTag(cacheTags.catalog, "max");
  revalidateTag(productTag(data.id), "max");
  return ok({ id: data.id });
});

export async function saveProduct(input: unknown) {
  return runSaveProduct(input);
}

const runAdjustStock = createAction(stockAdjustmentSchema, async (input) => {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { staff, supabase } = context;
  const { data: product, error: readError } = await supabase
    .from("products")
    .select("id, stock_qty")
    .eq("id", input.productId)
    .single();
  if (readError) throw readError;
  if (product.stock_qty == null) return fail("validation");
  const next = product.stock_qty + input.quantity;
  if (next < 0) return fail("validation");
  const { error } = await supabase
    .from("products")
    .update({ stock_qty: next })
    .eq("id", product.id);
  if (error) throw error;
  await recordAudit(staff, {
    action: "catalogue.product.stock_adjust",
    table: "products",
    rowId: product.id,
    diff: { before: product.stock_qty, after: next, reason: input.reason },
  });
  updateTag(cacheTags.catalog);
  revalidateTag(productTag(product.id), "max");
  return ok({ stockQty: next });
});

export async function adjustStock(input: unknown) {
  return runAdjustStock(input);
}

const runBulkPrice = createAction(bulkPriceSchema, async (input) => {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { staff, supabase } = context;
  const { data: products, error } = await supabase
    .from("products")
    .select("id, price_cents")
    .in("id", input.productIds);
  if (error) throw error;
  for (const product of products ?? []) {
    const next = Math.max(0, Math.round(product.price_cents * (1 + input.percent / 100)));
    const { error: updateError } = await supabase
      .from("products")
      .update({ price_cents: next })
      .eq("id", product.id);
    if (updateError) throw updateError;
  }
  await recordAudit(staff, {
    action: "catalogue.product.bulk_price",
    table: "products",
    diff: { percent: input.percent, productIds: input.productIds },
  });
  updateTag(cacheTags.catalog);
  for (const id of input.productIds) revalidateTag(productTag(id), "max");
  return ok({ count: products?.length ?? 0 });
});

export async function bulkPrice(input: unknown) {
  return runBulkPrice(input);
}

const runSaveCategory = createAction(categorySchema, async (input) => {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { staff, supabase } = context;
  const values = {
    slug: input.slug,
    name: input.name,
    kind: input.kind,
    parent_id: input.parentId ?? null,
    sort: input.sort,
    is_active: input.isActive,
  };
  const query = input.id
    ? supabase.from("categories").update(values).eq("id", input.id).select("id").single()
    : supabase.from("categories").insert(values).select("id").single();
  const { data, error } = await query;
  if (error) throw error;
  await recordAudit(staff, { action: input.id ? "catalogue.category.update" : "catalogue.category.create", table: "categories", rowId: data.id });
  updateTag(cacheTags.catalog);
  return ok({ id: data.id });
});

export async function saveCategory(input: unknown) {
  return runSaveCategory(input);
}

const runSaveGallery = createAction(galleryDesignSchema, async (input) => {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { staff, supabase } = context;
  const values = {
    slug: input.slug,
    title: input.title,
    description: input.description || null,
    service_slug: input.serviceSlug,
    sizes: input.sizes,
    papers: input.papers,
    finishes: input.finishes,
    languages: input.languages,
    colours: input.colours,
    occasions: input.occasions,
    pinned: input.pinned,
    is_published: input.isPublished,
  };
  const query = input.id
    ? supabase.from("gallery_designs").update(values).eq("id", input.id).select("id").single()
    : supabase.from("gallery_designs").insert(values).select("id").single();
  const { data, error } = await query;
  if (error) throw error;
  await recordAudit(staff, { action: input.id ? "gallery.design.update" : "gallery.design.create", table: "gallery_designs", rowId: data.id });
  updateTag(cacheTags.gallery);
  revalidateTag(designTag(data.id), "max");
  return ok({ id: data.id });
});

export async function saveGalleryDesign(input: unknown) {
  return runSaveGallery(input);
}

export async function saveProductImage(input: { productId: string; path: string; alt: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { data: existing } = await supabase
    .from("product_images")
    .select("sort")
    .eq("product_id", input.productId)
    .order("sort", { ascending: false })
    .limit(1);
  const sort = (existing?.[0]?.sort ?? -1) + 1;
  const { error } = await supabase
    .from("product_images")
    .insert({ product_id: input.productId, path: input.path, alt: input.alt, sort });
  if (error) throw error;
  updateTag(cacheTags.catalog);
  return ok({ done: true });
}

export async function saveGalleryImage(input: { designId: string; path: string; alt: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { data: existing } = await supabase
    .from("design_images")
    .select("sort")
    .eq("design_id", input.designId)
    .order("sort", { ascending: false })
    .limit(1);
  const sort = (existing?.[0]?.sort ?? -1) + 1;
  const { error } = await supabase
    .from("design_images")
    .insert({ design_id: input.designId, path: input.path, alt: input.alt, sort });
  if (error) throw error;
  updateTag(cacheTags.gallery);
  return ok({ done: true });
}

export async function deleteProductImage(input: { imageId: string; path: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { error: rowError } = await supabase.from("product_images").delete().eq("id", input.imageId);
  if (rowError) throw rowError;
  const { error: storageError } = await supabase.storage.from("catalog").remove([input.path]);
  if (storageError) throw storageError;
  updateTag(cacheTags.catalog);
  return ok({ done: true });
}

export async function deleteGalleryImage(input: { imageId: string; path: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { error: rowError } = await supabase.from("design_images").delete().eq("id", input.imageId);
  if (rowError) throw rowError;
  const { error: storageError } = await supabase.storage.from("catalog").remove([input.path]);
  if (storageError) throw storageError;
  updateTag(cacheTags.gallery);
  return ok({ done: true });
}

export async function reorderProductImages(input: { productId: string; imageIds: string[] }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  for (const [sort, imageId] of input.imageIds.entries()) {
    const { error } = await supabase
      .from("product_images")
      .update({ sort })
      .eq("id", imageId)
      .eq("product_id", input.productId);
    if (error) throw error;
  }
  updateTag(cacheTags.catalog);
  return ok({ done: true });
}

export async function reorderGalleryImages(input: { designId: string; imageIds: string[] }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  for (const [sort, imageId] of input.imageIds.entries()) {
    const { error } = await supabase
      .from("design_images")
      .update({ sort })
      .eq("id", imageId)
      .eq("design_id", input.designId);
    if (error) throw error;
  }
  updateTag(cacheTags.gallery);
  return ok({ done: true });
}

export async function deleteProduct(input: { productId: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { error } = await supabase.from("products").delete().eq("id", input.productId);
  if (error) throw error;
  updateTag(cacheTags.catalog);
  revalidateTag(productTag(input.productId), "max");
  return ok({ done: true });
}

export async function deleteCategory(input: { categoryId: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { error } = await supabase.from("categories").delete().eq("id", input.categoryId);
  if (error) throw error;
  updateTag(cacheTags.catalog);
  return ok({ done: true });
}

export async function deleteGalleryDesign(input: { designId: string }) {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { supabase } = context;
  const { error } = await supabase.from("gallery_designs").delete().eq("id", input.designId);
  if (error) throw error;
  updateTag(cacheTags.gallery);
  revalidateTag(designTag(input.designId), "max");
  return ok({ done: true });
}

const runImportProducts = createAction(productImportSchema, async (input) => {
  const context = await managerClient();
  if (!context) return fail("forbidden");
  const { staff, supabase } = context;
  const slugs = [...new Set(input.rows.map((row) => row.categorySlug))];
  const { data: categories, error: categoryError } = await supabase
    .from("categories")
    .select("id, slug")
    .in("slug", slugs);
  if (categoryError) throw categoryError;
  const categoryBySlug = new Map((categories ?? []).map((category) => [category.slug, category.id]));
  let count = 0;
  for (const row of input.rows) {
    const categoryId = categoryBySlug.get(row.categorySlug);
    if (!categoryId) continue;
    const { error } = await supabase
      .from("products")
      .upsert(
        {
          slug: row.slug,
          name: row.name,
          kind: row.kind,
          category_id: categoryId,
          price_cents: row.priceCents,
          stock_qty: row.stockQty,
          is_published: row.isPublished,
        },
        { onConflict: "slug" },
      );
    if (error) throw error;
    count += 1;
  }
  await recordAudit(staff, {
    action: "catalogue.product.csv_import",
    table: "products",
    diff: { count, attempted: input.rows.length },
  });
  updateTag(cacheTags.catalog);
  return ok({ count });
});

export async function importProducts(input: unknown) {
  return runImportProducts(input);
}
