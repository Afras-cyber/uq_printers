import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoAxeViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
}

/** Every JSON-LD block on the page, parsed. */
async function jsonLd(page: Page): Promise<Record<string, unknown>[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((block) => JSON.parse(block));
}

const canonical = (page: Page) => page.locator('link[rel="canonical"]');

const pages = [
  { path: "/offers", title: "Offers & deals" },
  { path: "/contact", title: "Contact us" },
  { path: "/faq", title: "Frequently asked questions" },
  { path: "/about", title: "About Unique Printers" },
  { path: "/privacy", title: "Privacy policy" },
  { path: "/terms", title: "Terms of service" },
  { path: "/refunds", title: "Refunds & cancellations" },
  { path: "/delivery", title: "Delivery & pickup" },
] as const;

for (const { path, title } of pages) {
  test(`${path} renders with metadata and passes axe`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveTitle(/ \| Unique Printers$/);
    await expect(canonical(page)).toHaveAttribute("href", new RegExp(`${path}$`));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{40,}/);
    await expectNoAxeViolations(page);
  });
}

test("policy copy uses the values the database enforces", async ({ page }) => {
  await page.goto("/faq");
  await page.getByText("How long is a quote valid?").click();
  await expect(page.getByText(/A quote is valid for \d+ days?\./)).toBeVisible();

  const faq = (await jsonLd(page)).find((block) => block["@type"] === "FAQPage");
  const questions = faq?.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
  expect(questions.length).toBeGreaterThanOrEqual(10);
  // ICU values are filled in, never left as {placeholders}.
  expect(questions.every((q) => !/[{}]/.test(q.acceptedAnswer.text))).toBe(true);

  await page.goto("/privacy");
  await expect(page.getByText(/for \d+ years? after your last order/)).toBeVisible();
  await page.goto("/delivery");
  await expect(page.getByText(/closed every Friday and on Poya days/)).toBeVisible();
});

test("contact: map loads on request, directions link and Store JSON-LD", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Show map" }).click();
  await expect(
    page.locator('iframe[title="Map showing Unique Printers in Avissawella"]'),
  ).toBeAttached();
  await expect(page.getByRole("link", { name: /Get directions/ })).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/,
  );
  const store = (await jsonLd(page)).find((block) => block["@type"] === "Store");
  expect(store).toMatchObject({ name: "Unique Printers", address: { addressCountry: "LK" } });
});

test("offers page lists live offers", async ({ page }) => {
  await page.goto("/offers");
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Wedding invitation sale" })).toHaveAttribute(
    "href",
    "/services/invitations",
  );
});

test.describe("catalogue SEO", () => {
  test("home has Store JSON-LD with opening hours", async ({ page }) => {
    await page.goto("/");
    const store = (await jsonLd(page)).find((block) => block["@type"] === "Store");
    expect(store?.openingHoursSpecification).toEqual(
      expect.arrayContaining([expect.objectContaining({ opens: "08:30", closes: "18:30" })]),
    );
    // Next renders the root canonical as the bare origin.
    await expect(canonical(page)).toHaveAttribute("href", /^https?:\/\/[^/]+\/?$/);
  });

  test("product page: Product + BreadcrumbList JSON-LD, printed copy only, no downloads", async ({
    page,
  }) => {
    await page.goto("/shop/grade-5-past-papers-2024");
    const blocks = await jsonLd(page);
    expect(blocks.find((b) => b["@type"] === "Product")).toMatchObject({
      name: "Grade 5 Scholarship Papers 2024 (printed)",
      offers: { priceCurrency: "LKR", price: "600.00", availability: "https://schema.org/InStock" },
    });
    const crumbs = blocks.find((b) => b["@type"] === "BreadcrumbList");
    expect((crumbs?.itemListElement as { name: string }[]).map((i) => i.name)).toEqual([
      "Shop",
      "Past papers",
      "Grade 5 Scholarship Papers 2024 (printed)",
    ]);
    await expect(canonical(page)).toHaveAttribute("href", /\/shop\/grade-5-past-papers-2024$/);

    // Past papers are physical products only (AGENTS.md hard invariant).
    await expect(
      page.getByText("Printed copy only. We do not sell digital downloads."),
    ).toBeVisible();
    await expect(page.locator("a[download], a[href$='.pdf' i]")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /download/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /download/i })).toHaveCount(0);
  });

  test("shop canonical drops filters except a main category", async ({ page }) => {
    await page.goto("/shop?q=pen&sort=newest");
    await expect(canonical(page)).toHaveAttribute("href", /\/shop$/);
    await page.goto("/shop?category=past-papers");
    await expect(canonical(page)).toHaveAttribute("href", /\/shop\?category=past-papers$/);
    await page.goto("/shop?category=past-papers&grade=grade-10");
    await expect(canonical(page)).toHaveAttribute("href", /\/shop$/);
  });

  test("robots.txt, sitemap.xml and manifest", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    for (const path of ["/admin", "/api", "/track", "/order", "/checkout", "/cart"]) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
    expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/services/invitations</loc>");
    expect(sitemap).toContain("/shop/grade-5-past-papers-2024</loc>");
    expect(sitemap).not.toContain("draft-scientific-calculator");
    expect(sitemap).not.toMatch(/\/(cart|checkout|track|admin)</);

    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest).toMatchObject({ name: "Unique Printers", start_url: "/" });
  });
});
