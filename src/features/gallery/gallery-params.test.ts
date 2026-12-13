import { describe, expect, it } from "vitest";
import { loadGalleryParams, sheetFilterCount, toGalleryQuery } from "./gallery-params";

describe("toGalleryQuery", () => {
  it("keeps valid slugs, dedupes and sorts for stable cache keys", () => {
    const query = toGalleryQuery(
      loadGalleryParams(
        "?size=a6,a5,a5&finish=Gold%20Foil,gold-foil&service=invitations&sort=newest",
      ),
    );
    expect(query).toMatchObject({
      service: "invitations",
      size: ["a5", "a6"],
      finish: ["gold-foil"],
      occasion: [],
      sort: "newest",
    });
  });

  it("falls back on bad sort and service values", () => {
    expect(toGalleryQuery(loadGalleryParams("?sort=random&service=../x"))).toMatchObject({
      sort: "trending",
      service: "",
    });
  });

  it("counts sheet filters without the occasion chips", () => {
    const query = toGalleryQuery(
      loadGalleryParams("?occasion=wedding&size=a5&finish=gold-foil&language=sinhala"),
    );
    expect(sheetFilterCount(query)).toBe(3);
  });
});
