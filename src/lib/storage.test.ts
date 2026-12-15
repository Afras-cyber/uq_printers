import { describe, expect, it } from "vitest";
import { catalogImageUrl } from "./storage";

describe("catalogImageUrl", () => {
  it("builds a public catalog bucket URL and encodes each segment", () => {
    expect(catalogImageUrl("products/a4 book.webp")).toBe(
      "https://placeholder.supabase.co/storage/v1/object/public/catalog/products/a4%20book.webp",
    );
  });
});
