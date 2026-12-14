import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

test.use(uniqueClientAddress);

const db = createServiceClient();
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << >>\n%%EOF\n");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);

const demo = (page: Page, purpose: "print" | "slip") =>
  page.locator(`[data-upload-demo="${purpose}"]`);
const fileIds = async (page: Page, purpose: "print" | "slip") =>
  ((await demo(page, purpose).locator("[data-file-ids]").textContent()) ?? "")
    .split(",")
    .filter(Boolean);

async function exists(fileId: string) {
  const { data } = await db!.storage.from("incoming").exists(fileId);
  return data;
}

test.describe("signed uploads", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!db, "needs Supabase keys in .env.local (uploads to the dev Storage)");
    await page.goto("/ui");
  });

  test("a real PDF uploads with progress, passes the server check and gets a file id", async ({
    page,
  }) => {
    const print = demo(page, "print");
    await print
      .locator('input[type="file"]')
      .setInputFiles({ name: "Wedding card.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(print.getByText(/· uploaded$/)).toBeVisible({ timeout: 20_000 });
    await expect(print.getByText("Wedding card.pdf")).toBeVisible();

    const [fileId] = await fileIds(page, "print");
    expect(fileId).toMatch(/^print\/[0-9a-f-]{36}\.pdf$/);
    expect(await exists(fileId)).toBe(true);
    await db!.storage.from("incoming").remove([fileId]);

    await new AxeBuilder({ page })
      .include('[data-upload-demo="print"]')
      .analyze()
      .then((r) => {
        expect(r.violations).toEqual([]);
      });
  });

  test("a file whose bytes do not match its extension is rejected and deleted", async ({
    page,
  }) => {
    const slip = demo(page, "slip");
    const responses: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "PUT" && req.url().includes("/object/upload/sign/incoming/slip/")) {
        responses.push(new URL(req.url()).pathname.split("/incoming/")[1]);
      }
    });
    await slip.locator('input[type="file"]').setInputFiles({
      name: "slip.png",
      mimeType: "image/png",
      buffer: Buffer.from("<html><script>alert(1)</script></html>"),
    });
    await expect(
      slip.getByText("This file's contents do not match its type, so we removed it."),
    ).toBeVisible({
      timeout: 20_000,
    });
    expect(await fileIds(page, "slip")).toEqual([]);
    expect(responses).toHaveLength(1);
    expect(await exists(responses[0])).toBe(false);
  });

  test("type, size and count limits are enforced before uploading", async ({ page }) => {
    const slip = demo(page, "slip");
    const input = slip.locator('input[type="file"]');
    await input.setInputFiles({
      name: "design.psd",
      mimeType: "image/vnd.adobe.photoshop",
      buffer: PNG,
    });
    await expect(slip.getByText("This file type is not accepted here.")).toBeVisible();
    await input.setInputFiles({
      name: "big.png",
      mimeType: "image/png",
      buffer: Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)]),
    });
    await expect(slip.getByText("This file is too large. The limit is 10 MB.")).toBeVisible();
    await slip.getByRole("button", { name: "Remove design.psd" }).click();
    await expect(slip.getByText("design.psd")).toHaveCount(0);

    // One slip at most: once it is uploaded the picker is disabled.
    await input.setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG });
    await expect(slip.getByText(/· uploaded$/)).toBeVisible({ timeout: 20_000 });
    await expect(input).toBeDisabled();
    const ids = await fileIds(page, "slip");
    expect(ids).toHaveLength(1);
    await db!.storage.from("incoming").remove(ids);
  });
});

test.describe("cleanup cron", () => {
  test("requires the cron secret", async ({ request }) => {
    expect((await request.post("/api/cron/cleanup")).status()).toBe(401);
    const wrong = await request.get("/api/cron/cleanup", {
      headers: { authorization: "Bearer not-the-secret" },
    });
    expect(wrong.status()).toBe(401);
  });

  test("deletes stale uploads and rate-limit windows with the secret", async ({
    request,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "Mutates shared Storage: run once.");
    test.skip(!process.env.CRON_SECRET, "needs CRON_SECRET in .env.local");
    const res = await request.post("/api/cron/cleanup", {
      headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({
      uploads: expect.any(Number),
      rateLimits: expect.any(Number),
    });
  });
});
