import { describe, expect, it } from "vitest";
import { toDesignSummary, toGalleryFacets } from "./mappers";

describe("toDesignSummary", () => {
  it("maps card fields and the first image", () => {
    expect(
      toDesignSummary({
        id: "d1",
        slug: "floral-gold-foil",
        title: "Floral gold foil card",
        service_slug: "invitations",
        occasions: ["wedding"],
        sizes: ["a5"],
        papers: ["art-card"],
        finishes: ["gold-foil"],
        languages: ["sinhala"],
        colours: ["gold"],
        pinned: true,
        design_images: [{ path: "designs/floral.webp", alt: "Floral card front", sort: 0 }],
      }),
    ).toEqual({
      id: "d1",
      slug: "floral-gold-foil",
      title: "Floral gold foil card",
      serviceSlug: "invitations",
      occasions: ["wedding"],
      sizes: ["a5"],
      papers: ["art-card"],
      finishes: ["gold-foil"],
      languages: ["sinhala"],
      colours: ["gold"],
      pinned: true,
      image: {
        src: "https://placeholder.supabase.co/storage/v1/object/public/catalog/designs/floral.webp",
        alt: "Floral card front",
      },
    });
  });
});

describe("toGalleryFacets", () => {
  it("collects distinct values in chip order, unknown ones alphabetically, other last", () => {
    const row = {
      service_slug: "invitations",
      occasions: ["other", "wedding"],
      sizes: ["dl", "a5"],
      papers: ["matte", "art-card"],
      finishes: [],
      colours: ["teal", "gold"],
      languages: ["english", "sinhala"],
    };
    const facets = toGalleryFacets([row, { ...row, occasions: ["birthday"], sizes: ["a5"] }]);
    expect(facets.occasion).toEqual(["wedding", "birthday", "other"]);
    expect(facets.size).toEqual(["a5", "dl"]);
    expect(facets.paper).toEqual(["art-card", "matte"]);
    expect(facets.colour).toEqual(["gold", "teal"]);
    expect(facets.language).toEqual(["sinhala", "english"]);
    expect(facets.finish).toEqual([]);
  });
});
