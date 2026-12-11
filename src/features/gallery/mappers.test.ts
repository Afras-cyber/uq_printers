import { describe, expect, it } from "vitest";
import { toDesignSummary } from "./mappers";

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
      pinned: true,
      image: {
        src: "https://placeholder.supabase.co/storage/v1/object/public/catalog/designs/floral.webp",
        alt: "Floral card front",
      },
    });
  });
});
