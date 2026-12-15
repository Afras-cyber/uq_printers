import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("public shell: top bar, nav for the viewport, footer and WhatsApp FAB", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "Unique Printers home" })).toBeVisible();
  await expect(banner.getByRole("link", { name: "Cart, empty" })).toHaveAttribute("href", "/cart");

  // Only one "Main" navigation is visible at a time: bottom nav on mobile, header nav on md+.
  const mainNav = page.getByRole("navigation", { name: "Main" });
  await expect(mainNav).toHaveCount(1);
  await expect(mainNav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  if (testInfo.project.name === "mobile") {
    await expect(mainNav).toHaveCSS("position", "fixed");
    await expect(mainNav.getByRole("link", { name: "Cart" })).toBeVisible();
  } else {
    await expect(mainNav.getByRole("link", { name: "Gallery" })).toBeVisible();
  }

  const fab = page.getByRole("link", { name: /Ask a question on WhatsApp/ });
  await expect(fab).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=/);
  await expect(fab).toHaveAttribute("rel", "noopener noreferrer");

  await expect(page.getByRole("contentinfo")).toContainText(/© \d{4} Unique Printers/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("showcase offer bar can be dismissed", async ({ page }) => {
  await page.goto("/ui");
  const bar = page.getByRole("region", { name: "Current offer" });
  await expect(bar).toContainText(/Ends in \d+d \d{2}h \d{2}m/);
  await bar.getByRole("button", { name: "Dismiss offer" }).click();
  await expect(bar).toBeHidden();
});
