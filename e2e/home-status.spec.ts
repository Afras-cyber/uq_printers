import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { colomboToday, createServiceClient } from "./support/db";

// Flips the hosted dev DB through every state get_shop_status() returns and checks that the
// home banner and the TopBar pill follow on the next request (status is never cached).
// It mutates shared rows, so it runs once (desktop project) and covers both viewports itself;
// every change is restored in `finally`. Leftovers are tagged "E2E" and cleaned up first.
const TAG = "E2E status check";
const viewports = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const;

async function expectStatus(page: Page, title: RegExp | string, pill: "Open" | "Closed") {
  await page.reload();
  const main = page.getByRole("main");
  await expect(main.getByText(title)).toBeVisible();
  await expect(page.getByRole("banner").getByText(pill, { exact: true })).toBeVisible();
}

async function expectAccessible(page: Page) {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.reload();
      await expect(page.getByRole("heading", { name: "Offers & deals" })).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
}

test("home follows opening hours, closures and emergency closure", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Mutates shared DB rows: run once.");
  const db = createServiceClient();
  test.skip(!db, "Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  if (!db) return;
  const today = colomboToday();
  // The forced opening ends at 23:59 Colombo; avoid crossing midnight mid-test.
  test.skip(today.minutesOfDay >= 23 * 60 + 50, "Too close to midnight in Colombo.");

  // Remove leftovers from an interrupted run before taking the snapshot.
  await db.from("closures").delete().like("reason", `${TAG}%`);
  await db
    .from("shop_settings")
    .update({ emergency_closed: false, emergency_message: null })
    .like("emergency_message", `${TAG}%`);

  const settings = await db
    .from("shop_settings")
    .select("singleton, emergency_closed, emergency_message")
    .single();
  const hours = await db
    .from("opening_hours")
    .select("weekday, opens, closes, is_closed")
    .eq("weekday", today.weekday)
    .single();
  const closure = await db.from("closures").select("id").eq("date", today.date).maybeSingle();
  expect(settings.error ?? hours.error ?? closure.error).toBeNull();
  test.skip(!!closure.data, "A real closure exists today; not touching it.");
  if (!settings.data || !hours.data) return;
  const original = { settings: settings.data, hours: hours.data };

  try {
    await page.goto("/");

    // Open: today 00:00–23:59, no closure, no emergency.
    let res = await db
      .from("opening_hours")
      .update({ opens: "00:00", closes: "23:59", is_closed: false })
      .eq("weekday", today.weekday);
    expect(res.error).toBeNull();
    res = await db
      .from("shop_settings")
      .update({ emergency_closed: false })
      .eq("singleton", original.settings.singleton);
    expect(res.error).toBeNull();
    await expectStatus(page, "Open now · closes 11:59 PM", "Open");
    await expectAccessible(page);

    // Closure for today: closed with the staff reason in the title.
    res = await db
      .from("closures")
      .insert({ date: today.date, reason: `${TAG} closure`, kind: "other" });
    expect(res.error).toBeNull();
    await expectStatus(page, `Closed today · ${TAG} closure`, "Closed");
    await expect(page.getByRole("main").getByText(/You can still place an order/)).toBeVisible();
    await expectAccessible(page);
    await db.from("closures").delete().eq("date", today.date).like("reason", `${TAG}%`);

    // Weekly closed day (like Friday).
    res = await db
      .from("opening_hours")
      .update({ opens: null, closes: null, is_closed: true })
      .eq("weekday", today.weekday);
    expect(res.error).toBeNull();
    await expectStatus(page, /^Closed today$/, "Closed");

    // Emergency closure wins over everything and shows the staff message.
    res = await db
      .from("shop_settings")
      .update({ emergency_closed: true, emergency_message: `${TAG}: power cut.` })
      .eq("singleton", original.settings.singleton);
    expect(res.error).toBeNull();
    await expectStatus(page, "Closed right now", "Closed");
    await expect(
      page.getByRole("main").getByText(new RegExp(`^${TAG}: power cut\\.`)),
    ).toBeVisible();
  } finally {
    await db.from("closures").delete().eq("date", today.date).like("reason", `${TAG}%`);
    await db.from("opening_hours").update(original.hours).eq("weekday", today.weekday);
    await db
      .from("shop_settings")
      .update({
        emergency_closed: original.settings.emergency_closed,
        emergency_message: original.settings.emergency_message,
      })
      .eq("singleton", original.settings.singleton);
  }
});
