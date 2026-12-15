import { describe, expect, it } from "vitest";
import { productJsonLd } from "./json-ld";
import type { ProductDetail } from "./types";

const product: ProductDetail = {
  id: "p1",
  slug: "grade-10-maths-past-papers-2023",
  name: "Grade 10 Past Papers",
  kind: "past_paper",
  priceCents: 65050,
  compareAtCents: null,
  stock: { state: "out" },
  maxQty: 0,
  image: null,
  description: null,
  category: { id: "c1", slug: "past-papers", name: "Past papers" },
  grade: "grade-10",
  medium: "sinhala",
  subject: "mathematics",
  year: 2023,
  images: [],
};

describe("productJsonLd", () => {
  it("builds an LKR offer with stock availability", () => {
    const ld = productJsonLd(product);
    expect(ld.offers).toMatchObject({
      price: "650.50",
      priceCurrency: "LKR",
      availability: "https://schema.org/OutOfStock",
    });
    expect(ld.url).toMatch(/\/shop\/grade-10-maths-past-papers-2023$/);
    expect(ld).not.toHaveProperty("description");
    expect(ld).not.toHaveProperty("image");
  });
});
