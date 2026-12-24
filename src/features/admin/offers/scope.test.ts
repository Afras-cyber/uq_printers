import { describe, expect, it } from "vitest";
import {
  RELOAD_SERVICE,
  presetTargets,
  previewScope,
  type ScopeCatalog,
  type TargetDraft,
} from "./scope";

const catalog: ScopeCatalog = {
  categories: [
    { id: "cat-books", name: "Books", parentId: null },
    { id: "cat-papers", name: "Past papers", parentId: "cat-books" },
    { id: "cat-pens", name: "Pens", parentId: null },
  ],
  products: [
    { id: "p-pen", name: "Pen", kind: "stationery", categoryId: "cat-pens", isPublished: true },
    {
      id: "p-draft",
      name: "Draft pen",
      kind: "stationery",
      categoryId: "cat-pens",
      isPublished: false,
    },
    {
      id: "p-ol",
      name: "O/L paper",
      kind: "past_paper",
      categoryId: "cat-papers",
      isPublished: true,
    },
    {
      id: "p-story",
      name: "Story",
      kind: "story_book",
      categoryId: "cat-books",
      isPublished: true,
    },
  ],
  services: [
    { slug: "invitations", name: "Invitations" },
    { slug: "certificates", name: "Certificates" },
    { slug: RELOAD_SERVICE, name: "Mobile reload" },
  ],
  designs: [
    { id: "d-rose", title: "Rose", serviceSlug: "invitations", isPublished: true },
    { id: "d-cert", title: "Cert", serviceSlug: "certificates", isPublished: true },
  ],
};

const t = (
  type: TargetDraft["type"],
  ref: string | null = null,
  isExclusion = false,
): TargetDraft => ({
  type,
  ref,
  isExclusion,
});

describe("previewScope", () => {
  it("Everything covers published products, services except reload, and designs", () => {
    expect(previewScope([t("all")], catalog)).toEqual({
      products: 3,
      services: ["Invitations", "Certificates"],
      designs: 2,
      empty: false,
    });
  });

  it("reload is covered only when targeted by name", () => {
    expect(previewScope([t("all_services")], catalog).services).not.toContain("Mobile reload");
    expect(previewScope([t("service", RELOAD_SERVICE)], catalog).services).toEqual([
      "Mobile reload",
    ]);
  });

  it("exclusions remove items from a broader target", () => {
    const preview = previewScope(
      [t("all_products"), t("product_kind", "past_paper", true)],
      catalog,
    );
    expect(preview.products).toBe(2);
  });

  it("a category covers its child categories, like offer_covers_product", () => {
    expect(previewScope([t("category", "cat-books")], catalog).products).toBe(2);
  });

  it("a design is covered by its service, or by itself", () => {
    expect(previewScope([t("service", "invitations")], catalog).designs).toBe(1);
    expect(previewScope([t("design", "d-cert")], catalog)).toMatchObject({
      designs: 1,
      services: [],
    });
    expect(previewScope([t("all_services"), t("design", "d-rose", true)], catalog).designs).toBe(1);
  });

  it("flags an offer that matches nothing, ignoring rows without a choice yet", () => {
    expect(previewScope([t("product", null)], catalog).empty).toBe(true);
    expect(previewScope([t("all_products"), t("all_products", null, true)], catalog).empty).toBe(
      true,
    );
  });
});

describe("presetTargets", () => {
  it("builds one inclusion target per preset", () => {
    expect(presetTargets("everything", catalog)).toEqual([t("all")]);
    expect(presetTargets("oneService", catalog)).toEqual([t("service", "invitations")]);
    expect(presetTargets("productKind", catalog)).toEqual([t("product_kind", "stationery")]);
    expect(presetTargets("items", catalog)).toEqual([t("product", "p-pen")]);
  });
});
