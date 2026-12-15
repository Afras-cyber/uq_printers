import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const services = [
  { slug: "invitations", name: "Invitation printing", section: "Choose your options" },
  { slug: "certificates", name: "Certificate printing", section: "Price per certificate" },
  { slug: "photocopy-laminating", name: "Photocopy & laminating", section: "Photocopying" },
  { slug: "other-printing", name: "Other printing", section: "Tell us what you need" },
  { slug: "mobile-reload", name: "Mobile reload", section: "Request a reload" },
] as const;

async function expectNoAxeViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
}

test("services landing lists every service and the shop / quote cards", async ({ page }) => {
  await page.goto("/services");
  await expect(page).toHaveTitle(/Printing services/);
  await expect(page.getByRole("heading", { level: 1, name: "Our services" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Services or gallery" }).getByRole("link", {
      name: "Services",
    }),
  ).toHaveAttribute("aria-current", "page");

  const main = page.getByRole("main");
  for (const { slug, name } of services) {
    await expect(main.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute(
      "href",
      `/services/${slug}`,
    );
  }
  await expect(main.getByRole("link", { name: /^Invitation printing Popular/ })).toContainText(
    "from Rs. 60 / card",
  );
  await expect(main.getByRole("link", { name: "Visit the shop" })).toHaveAttribute("href", "/shop");
  await expect(main.getByRole("link", { name: "Request a quote" })).toHaveAttribute(
    "href",
    "/services/other-printing",
  );
  await expectNoAxeViolations(page);
});

for (const { slug, name, section } of services) {
  test(`${slug} page renders and is accessible`, async ({ page }) => {
    await page.goto(`/services/${slug}`);
    await expect(page).toHaveTitle(`${name} | Unique Printers`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to services" })).toHaveAttribute(
      "href",
      "/services",
    );
    await expect(page.getByRole("heading", { level: 2, name: section, exact: true })).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

test("option choices are kept in the URL and survive a reload", async ({ page }) => {
  await page.goto("/services/invitations");
  const size = page.getByRole("group", { name: "Size" });
  await expect(size.getByRole("radio", { name: "A5" })).toBeChecked();

  await size.getByText("DL", { exact: true }).click();
  await page.getByRole("group", { name: "What is it for?" }).getByText("Birthday").click();
  await expect(page).toHaveURL(/size=dl/);
  await expect(page).toHaveURL(/occasion=birthday/);

  await page.reload();
  await expect(size.getByRole("radio", { name: "DL" })).toBeChecked();
  await expect(
    page.getByRole("group", { name: "What is it for?" }).getByRole("radio", { name: "Birthday" }),
  ).toBeChecked();

  // Arrow keys move within the group like native radios.
  await size.getByRole("radio", { name: "DL" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(size.getByRole("radio", { name: "Custom size" })).toBeChecked();
  await expect(page).toHaveURL(/size=custom/);
});

test("mobile reload network and amount pickers", async ({ page }) => {
  await page.goto("/services/mobile-reload?network=hutch&amount=50000");
  await expect(page.getByRole("radio", { name: "Hutch" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Rs. 500" })).toBeChecked();
  await page.getByRole("group", { name: "Amount" }).getByText("Other").click();
  await expect(page).toHaveURL(/amount=other/);
  await expect(page.getByText(/Reloads are processed when we open/)).toBeVisible();
});

test("photocopy prices keep the staff-set order", async ({ page }) => {
  await page.goto("/services/photocopy-laminating");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Photocopying",
    "Laminating",
    "Send your file",
  ]);
  await expect(page.getByRole("main")).toContainText("Rs. 8 / page");
});

// Runtime slugs stream after the prerendered shell, so the status may already be 200 (Next 16
// Cache Components); the streamed not-found page carries noindex instead.
test("unknown service slug shows the not-found page with noindex", async ({ page }) => {
  await page.goto("/services/not-a-service");
  await expect(page.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});
