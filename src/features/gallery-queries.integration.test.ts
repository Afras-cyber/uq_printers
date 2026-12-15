import { describe, expect, it } from "vitest";
import { gallerySorts, loadGalleryParams, toGalleryQuery } from "@/features/gallery/gallery-params";
import {
  getDesign,
  getGalleryFacets,
  getGalleryPage,
  getSimilarDesigns,
} from "@/features/gallery/queries";

const query = (search: string) => toGalleryQuery(loadGalleryParams(search));

async function walk(search: string, pageSize: number) {
  const first = await getGalleryPage(query(search), null, pageSize);
  const slugs = first.items.map((d) => d.slug);
  let cursor = first.nextCursor;
  for (let guard = 0; cursor && guard < 50; guard++) {
    const page = await getGalleryPage(query(search), cursor, pageSize);
    expect(page.total).toBeNull();
    slugs.push(...page.items.map((d) => d.slug));
    cursor = page.nextCursor;
  }
  return { total: first.total, slugs };
}

// Runs against the seeded hosted dev DB (supabase/seed.sql) as anon.
describe("gallery queries (anon, hosted dev DB)", () => {
  it.each(gallerySorts)("keyset pages cover every design once (%s)", async (sort) => {
    const all = await getGalleryPage(query(`?sort=${sort}`), null, 100);
    const { total, slugs } = await walk(`?sort=${sort}`, 3);
    expect(total).toBe(all.items.length);
    expect(slugs).toEqual(all.items.map((d) => d.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("trending order puts the pinned design first", async () => {
    const { items } = await getGalleryPage(query(""), null, 3);
    expect(items[0]).toMatchObject({ slug: "floral-gold-foil", pinned: true });
  });

  it("ORs values within a facet and ANDs across facets", async () => {
    const weddingOrBirthday = await getGalleryPage(query("?occasion=wedding,birthday"), null, 100);
    expect(
      weddingOrBirthday.items.every((d) =>
        d.occasions.some((o) => o === "wedding" || o === "birthday"),
      ),
    ).toBe(true);
    expect(weddingOrBirthday.items.map((d) => d.slug)).toEqual(
      expect.arrayContaining(["floral-gold-foil", "balloon-birthday"]),
    );

    const narrowed = await getGalleryPage(
      query("?occasion=wedding&finish=gold-foil&size=a5"),
      null,
      100,
    );
    expect(narrowed.items.map((d) => d.slug)).toEqual(["floral-gold-foil"]);

    const none = await getGalleryPage(query("?occasion=wedding&language=tamil&size=a6"), null, 100);
    expect(none).toEqual({ items: [], nextCursor: null, total: 0 });
  });

  it("facets come from published designs", async () => {
    const facets = await getGalleryFacets();
    expect(facets.occasion.slice(0, 2)).toEqual(["wedding", "birthday"]);
    expect(facets.service).toEqual(expect.arrayContaining(["invitations", "certificates"]));
    expect(facets.colour.length).toBeGreaterThan(3);
  });

  it("design detail and similar designs", async () => {
    const result = await getDesign("floral-gold-foil");
    if (!result || !("design" in result)) throw new Error("design missing");
    expect(result.design).toMatchObject({ serviceSlug: "invitations", sizes: ["a5"] });
    const similar = await getSimilarDesigns(result.design);
    expect(similar.length).toBeGreaterThan(0);
    expect(
      similar.every((d) => d.serviceSlug === "invitations" && d.slug !== "floral-gold-foil"),
    ).toBe(true);
    expect(await getDesign("no-such-design")).toBeNull();
  });
});
