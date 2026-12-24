import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type TargetType = Enums["offer_target_type"];
export type ProductKind = Enums["product_kind"];

/** One row of the "Applies to" builder. `ref` is a service slug, product kind or id. */
export type TargetDraft = { type: TargetType; ref: string | null; isExclusion: boolean };

/** What an offer can cover, loaded once for the live preview. */
export type ScopeCatalog = {
  products: {
    id: string;
    name: string;
    kind: ProductKind;
    categoryId: string;
    isPublished: boolean;
  }[];
  categories: { id: string; name: string; parentId: string | null }[];
  services: { slug: string; name: string }[];
  designs: { id: string; title: string; serviceSlug: string; isPublished: boolean }[];
};

/** Mobile reload is only covered when it is targeted by name (Plan §8.5a "Everything"). */
export const RELOAD_SERVICE = "mobile-reload";
export const PRODUCT_KINDS: ProductKind[] = [
  "stationery",
  "school_book",
  "story_book",
  "past_paper",
];
export const BROAD_TYPES: TargetType[] = ["all", "all_services", "all_products"];
export const MAX_TARGETS = 50;

export const needsRef = (type: TargetType) => !BROAD_TYPES.includes(type);

export type ScopePreset =
  "everything" | "allServices" | "oneService" | "allProducts" | "productKind" | "items";

export function presetTargets(preset: ScopePreset, catalog: ScopeCatalog): TargetDraft[] {
  const include = (type: TargetType, ref: string | null = null) => ({
    type,
    ref,
    isExclusion: false,
  });
  switch (preset) {
    case "everything":
      return [include("all")];
    case "allServices":
      return [include("all_services")];
    case "oneService":
      return [include("service", catalog.services[0]?.slug ?? null)];
    case "allProducts":
      return [include("all_products")];
    case "productKind":
      return [include("product_kind", "stationery")];
    case "items":
      return [include("product", catalog.products[0]?.id ?? null)];
  }
}

// --- Matching: the same rules as public.offer_covers_product (S6.1) ------------------------

type Product = ScopeCatalog["products"][number];

function productHit(target: TargetDraft, product: Product, parentId: string | null) {
  switch (target.type) {
    case "all":
    case "all_products":
      return true;
    case "product_kind":
      return target.ref === product.kind;
    case "category":
      // A category also covers its child categories' products.
      return target.ref === product.categoryId || (parentId !== null && target.ref === parentId);
    case "product":
      return target.ref === product.id;
    default:
      return false;
  }
}

function serviceHit(target: TargetDraft, slug: string) {
  switch (target.type) {
    case "all":
    case "all_services":
      return slug !== RELOAD_SERVICE;
    case "service":
      return target.ref === slug;
    default:
      return false;
  }
}

function covered(targets: TargetDraft[], hit: (target: TargetDraft) => boolean) {
  let included = false;
  for (const target of targets) {
    if (!hit(target)) continue;
    if (target.isExclusion) return false;
    included = true;
  }
  return included;
}

export function coversProduct(targets: TargetDraft[], product: Product, parentId: string | null) {
  return covered(targets, (target) => productHit(target, product, parentId));
}

export function coversService(targets: TargetDraft[], slug: string) {
  return covered(targets, (target) => serviceHit(target, slug));
}

/** A quote started from a design is covered by the design itself or by its service. */
export function coversDesign(targets: TargetDraft[], design: ScopeCatalog["designs"][number]) {
  return covered(
    targets,
    (target) =>
      (target.type === "design" && target.ref === design.id) ||
      serviceHit(target, design.serviceSlug),
  );
}

export type ScopePreview = {
  /** Published products only: what customers can buy. */
  products: number;
  services: string[];
  designs: number;
  empty: boolean;
};

export function previewScope(targets: TargetDraft[], catalog: ScopeCatalog): ScopePreview {
  const usable = targets.filter((target) => !needsRef(target.type) || target.ref);
  const parentOf = new Map(catalog.categories.map((category) => [category.id, category.parentId]));
  const products = catalog.products.filter(
    (product) =>
      product.isPublished &&
      coversProduct(usable, product, parentOf.get(product.categoryId) ?? null),
  ).length;
  const services = catalog.services
    .filter((service) => coversService(usable, service.slug))
    .map((service) => service.name);
  const designs = catalog.designs.filter(
    (design) => design.isPublished && coversDesign(usable, design),
  ).length;
  return { products, services, designs, empty: products + services.length + designs === 0 };
}
