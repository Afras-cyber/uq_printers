import "server-only";
import { createClient } from "@/lib/supabase/server";
import { QueryError } from "@/lib/query-error";

export async function listAdminProducts() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*, category:categories(id, name, slug), product_images(id, path, alt, sort)")
    .order("updated_at", { ascending: false });
  if (error) throw new QueryError("listAdminProducts", error);
  return data;
}

export async function getAdminProduct(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*, product_images(id, path, alt, sort)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new QueryError("getAdminProduct", error);
  return data;
}

export async function listAdminCategories() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new QueryError("listAdminCategories", error);
  return data;
}

export async function listAdminGallery() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gallery_designs")
    .select("*, design_images(id, path, alt, sort)")
    .order("pinned", { ascending: false })
    .order("trend_score", { ascending: false });
  if (error) throw new QueryError("listAdminGallery", error);
  return data;
}

export async function getAdminGalleryDesign(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gallery_designs")
    .select("*, design_images(id, path, alt, sort)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new QueryError("getAdminGalleryDesign", error);
  return data;
}

export async function listAdminServices() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select("slug, name")
    .eq("is_active", true)
    .order("sort", { ascending: true });
  if (error) throw new QueryError("listAdminServices", error);
  return data;
}
