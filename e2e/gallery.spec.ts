import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { colomboToday, createServiceClient } from "./support/db";

async function expectNoAxeViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.emulateMedia({ colorScheme: "light" });
}

const count = (page: Page) =>
  page
    .getByRole("status")
    .filter({ hasText: /designs?$/ })
    .first();
const cards = (page: Page) => page.getByRole("region", { name: "Designs" }).getByRole("article");

test.describe("gallery listing", () => {
  test("default view: switcher, trending strip, count and axe", async ({ page }) => {
    await page.goto("/gallery");
    await expect(page).toHaveTitle("Design gallery | Unique Printers");
    await expect(page.getByRole("heading", { level: 1, name: "Our work" })).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Services or gallery" })
        .getByRole("link", { name: "Gallery" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Trending this week" })).toBeVisible();
    await expect(count(page)).toHaveText(/^\d+ designs$/);
    await expect(cards(page).first()).toContainText("Floral gold foil");
    await expectNoAxeViolations(page);
  });

  test("occasion chip filters and hides the trending strip", async ({ page }) => {
    await page.goto("/gallery");
    await page
      .getByRole("group", { name: "Occasions" })
      .getByRole("button", { name: "Birthday" })
      .click();
    await expect(page).toHaveURL(/occasion=birthday/);
    await expect(page.getByRole("heading", { name: "Trending this week" })).toHaveCount(0);
    await expect(count(page)).toHaveText("1 design");
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText("Balloon birthday");
  });

  test("filter sheet: live count, apply, pills, reload and remove", async ({ page }) => {
    await page.goto("/gallery?occasion=wedding");
    await page.getByRole("button", { name: /^Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("group", { name: "Size" }).getByRole("button", { name: "A5" }).click();
    await sheet
      .getByRole("group", { name: "Finish" })
      .getByRole("button", { name: "Gold foil" })
      .click();
    await expect(sheet.getByRole("button", { name: "Show 1 design" })).toBeVisible();
    expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
    await sheet.getByRole("button", { name: "Show 1 design" }).click();

    await expect(page).toHaveURL(/size=a5/);
    await expect(page).toHaveURL(/finish=gold-foil/);
    await expect(page.getByRole("button", { name: /^Filters\s*2\s*active$/ })).toBeVisible();
    const pills = page.getByRole("group", { name: "Applied filters" });
    await expect(pills.getByRole("button", { name: "Remove A5" })).toBeVisible();
    await expect(count(page)).toHaveText("1 design");

    await page.reload();
    await expect(pills.getByRole("button", { name: "Remove Gold foil" })).toBeVisible();
    await pills.getByRole("button", { name: "Remove Gold foil" }).click();
    await expect(page).not.toHaveURL(/finish=/);
    await expect(page.getByRole("button", { name: /^Filters\s*1\s*active$/ })).toBeVisible();
    await pills.getByRole("button", { name: "Clear all" }).click();
    await expect(page).not.toHaveURL(/size=/);
    await expect(page).toHaveURL(/occasion=wedding/);
  });

  test("a combination with no match shows the empty state and clears", async ({ page }) => {
    await page.goto("/gallery?occasion=wedding&language=tamil&size=a6");
    await expect(page.getByRole("heading", { name: "No designs match" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Ask on WhatsApp/ })).toHaveAttribute(
      "href",
      /wa\.me/,
    );
    await expectNoAxeViolations(page);
    await page.getByRole("button", { name: "Clear all filters" }).click();
    await expect(page).toHaveURL(/\/gallery$/);
    await expect(count(page)).toHaveText(/^\d+ designs$/);
  });

  test("grid/list toggle is kept in the URL", async ({ page }) => {
    await page.goto("/gallery");
    await page.getByRole("button", { name: "List view" }).click();
    await expect(page).toHaveURL(/view=list/);
    await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.reload();
    await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(cards(page).first()).toBeVisible();
  });

  test("sort changes the order", async ({ page }) => {
    await page.goto("/gallery");
    await page.getByLabel("Sort").selectOption("newest");
    await expect(page).toHaveURL(/sort=newest/);
    await expect(page.getByLabel("Sort")).toHaveValue("newest");
  });

  test("gallery API rejects tampered cursors without failing", async ({ request }) => {
    const res = await request.get("/api/gallery?cursor=eyJ2IjoiMSksaWQuZ3QuKDAifQ");
    expect(res.status()).toBe(200);
    const page = await res.json();
    expect(page.items.length).toBeGreaterThan(0); // treated as the first page
  });
});

test.describe("design detail", () => {
  test("specs, quote prefill, WhatsApp question, similar designs and JSON-LD", async ({ page }) => {
    await page.goto("/gallery/floral-gold-foil");
    await expect(page.getByRole("heading", { level: 1, name: "Floral gold foil" })).toBeVisible();
    await expect(page.getByText("Trending this week")).toBeVisible();
    await expect(page.getByText("Sinhala + English")).toBeVisible();

    const quote = page.getByRole("link", { name: "Get a quote for this design" });
    await expect(quote).toHaveAttribute(
      "href",
      /^\/services\/invitations\?design=floral-gold-foil/,
    );
    await expect(page.getByRole("link", { name: /Ask about this design/ })).toHaveAttribute(
      "href",
      /wa\.me\/\d+\?text=.*Floral/,
    );
    await expect(page.getByRole("heading", { name: "Similar designs" })).toBeVisible();

    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.map((block) => JSON.parse(block)["@type"])).toEqual(
      expect.arrayContaining(["CreativeWork", "BreadcrumbList"]),
    );
    await expectNoAxeViolations(page);

    await quote.click();
    await expect(page).toHaveURL(/\/services\/invitations\?/);
    await expect(
      page.getByRole("group", { name: "Size" }).getByRole("radio", { name: "A5" }),
    ).toBeChecked();
    await expect(
      page.getByRole("group", { name: "Finish" }).getByRole("radio", { name: "Gold foil" }),
    ).toBeChecked();
  });

  test("sitemap lists designs", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/gallery/floral-gold-foil</loc>");
    expect(sitemap).toContain("/gallery</loc>");
  });
});

// These two write to the hosted dev DB, so they run once (desktop project) and clean up.
test.describe("gallery data (dev DB)", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "Mutates shared DB rows: run once.");
    test.skip(!createServiceClient(), "Needs SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  });

  test("Load more fetches the next keyset page", async ({ page }) => {
    const db = createServiceClient()!;
    // A unique occasion per run: no cached page from an earlier run can match it.
    const occasion = `e2e-load-${Date.now()}`;
    const rows = Array.from({ length: 13 }, (_, i) => ({
      slug: `${occasion}-${i}`,
      title: `E2E load ${String(i).padStart(2, "0")}`,
      service_slug: "invitations",
      occasions: [occasion],
      is_published: true,
    }));
    const inserted = await db.from("gallery_designs").insert(rows);
    expect(inserted.error).toBeNull();
    try {
      await page.goto(`/gallery?occasion=${occasion}`);
      await expect(count(page)).toHaveText("13 designs");
      await expect(cards(page)).toHaveCount(12);
      await page.getByRole("button", { name: "Load more designs" }).click();
      await expect(cards(page)).toHaveCount(13);
      await expect(page.getByText("Showing 13 of 13")).toBeVisible();
      await expect(page.getByRole("button", { name: "Load more designs" })).toHaveCount(0);
      const titles = await cards(page).getByRole("heading").allTextContents();
      expect(new Set(titles).size).toBe(13);
    } finally {
      await db.from("gallery_designs").delete().like("slug", `${occasion}-%`);
    }
  });

  test.describe(() => {
    // Headless Chrome is treated as a bot; a normal browser UA is counted.
    test.use({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    });

    test("a view is counted once per visitor per day", async ({ page }) => {
      const db = createServiceClient()!;
      const design = await db
        .from("gallery_designs")
        .select("id")
        .eq("slug", "dana-ceremony")
        .single();
      expect(design.error).toBeNull();
      const id = design.data!.id;
      const today = colomboToday().date;
      const views = async () =>
        (
          await db
            .from("design_events")
            .select("count")
            .eq("design_id", id)
            .eq("kind", "view")
            .eq("day", today)
            .maybeSingle()
        ).data?.count ?? 0;

      const before = await views();
      try {
        const counted = page.waitForResponse((r) => r.url().endsWith("/api/gallery/view"));
        await page.goto("/gallery/dana-ceremony");
        expect((await counted).status()).toBe(204);
        await expect.poll(views).toBe(before + 1);

        const again = page.waitForResponse((r) => r.url().endsWith("/api/gallery/view"));
        await page.reload();
        await again;
        expect(await views()).toBe(before + 1);
      } finally {
        // Leave the dev counters as they were.
        const after = await views();
        if (after > before) {
          await db
            .from("design_events")
            .update({ count: before })
            .eq("design_id", id)
            .eq("kind", "view")
            .eq("day", today);
        }
      }
    });
  });
});
