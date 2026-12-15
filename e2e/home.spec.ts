import { randomInt } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Banner title for every state of get_shop_status() (messages shopStatus.*).
const statusTitle = /^(Open now · closes|Closed (today|now|for today|right now))/;

test.describe("home page", () => {
  test("shows live status, every section and the shop pill", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");

    // Open or closed depends on the clock and DB; S3.3 flips the DB to check both states.
    await expect(main.getByText(statusTitle)).toBeVisible();
    await expect(page.getByRole("banner").getByText(/^(Open|Closed)$/)).toBeVisible();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Invitations, certificates & everyday printing",
    );
    await expect(main.getByRole("link", { name: "Order invitations" })).toHaveAttribute(
      "href",
      "/services/invitations",
    );
    await expect(main.getByRole("link", { name: /Questions\? Chat with us/ })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/\d+\?text=/,
    );

    for (const name of [
      "Printing services",
      "Trending designs",
      "Offers & deals",
      "Shop",
      "How ordering works",
      "Track your order",
      "Delivery & payment",
      "Visit us",
    ]) {
      await expect(main.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    }
    await expect(main.getByRole("link", { name: /Invitation printing/ })).toHaveAttribute(
      "href",
      "/services/invitations",
    );
    await expect(
      page.getByRole("navigation", { name: "Shop categories" }).getByRole("link"),
    ).toHaveCount(4);
    await expect(main.getByText(/Closed every Friday and on Poya days/)).toBeVisible();
  });

  test("quick track form validates before leaving the page", async ({ page }) => {
    // Its own address and phone, so the track limits (per address and per phone) never carry over.
    await page.setExtraHTTPHeaders({
      "x-forwarded-for": `2001:db8::${randomInt(1, 2 ** 32).toString(16)}`,
    });
    await page.goto("/");
    const form = page.getByRole("region", { name: "Track your order" });
    await form.getByRole("button", { name: "Track order" }).click();

    const phone = form.getByLabel("Phone number");
    await expect(phone).toBeFocused();
    await expect(phone).toHaveAccessibleDescription("Enter your phone number.");
    await expect(form.getByLabel("Order ID")).toHaveAccessibleDescription("Enter your order ID.");

    await phone.fill(`077 ${randomInt(100, 1000)} ${randomInt(1000, 10_000)}`);
    await form.getByLabel("Order ID").fill("up1042");
    await form.getByRole("button", { name: "Track order" }).click();
    // /track takes the hand-off once: it fills the form, clears storage and looks the order up.
    await expect(page).toHaveURL(/\/track$/);
    // The home page stays mounted (hidden) after navigating, so target the /track field.
    await expect(page.locator("#track-code")).toHaveValue("UP-1042");
    await expect(
      page.getByRole("alert").filter({ hasText: "We could not find that order" }),
    ).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("up_track_prefill"))).toBeNull();
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`has no axe violations (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Offers & deals" })).toBeVisible();
      await expect(page.getByRole("main").getByText(statusTitle)).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
});
