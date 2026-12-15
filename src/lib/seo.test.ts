import { describe, expect, it } from "vitest";
import { absoluteUrl, breadcrumbJsonLd, faqJsonLd, serializeJsonLd } from "./seo";

describe("serializeJsonLd", () => {
  it("escapes < so a value cannot close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});

describe("JSON-LD builders", () => {
  it("builds absolute breadcrumb URLs in order", () => {
    const crumbs = breadcrumbJsonLd([
      { name: "Shop", path: "/shop" },
      { name: "Geometry Box", path: "/shop/geometry-box" },
    ]);
    expect(crumbs.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Shop", item: absoluteUrl("/shop") },
      {
        "@type": "ListItem",
        position: 2,
        name: "Geometry Box",
        item: absoluteUrl("/shop/geometry-box"),
      },
    ]);
    expect(absoluteUrl("/shop")).toMatch(/^https?:\/\/[^/]+\/shop$/);
  });

  it("maps FAQ items to Question/Answer", () => {
    expect(faqJsonLd([{ question: "Q?", answer: "A." }]).mainEntity).toEqual([
      { "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "A." } },
    ]);
  });
});
