import { afterEach, describe, expect, it, vi } from "vitest";
import { renderEmail, type OutboxEmail } from "./render.ts";
import { drainOutbox } from "./worker.ts";

const base: OutboxEmail = {
  id: "row-1",
  template: "order_received",
  to: "nimal@example.com",
  name: "Nimal",
  code: "UP-1234",
  kind: "shop",
  total_cents: 125050,
  delivery_fee_pending: false,
  courier_name: null,
  tracking_number: null,
  valid_until: null,
  reject_reason: null,
  shop_name: "Unique Printers",
  shop_phone: "+94770000000",
  shop_address: "Main Street, Avissawella",
};
const site = "https://example.test/";

describe("renderEmail", () => {
  it.each([
    "order_received",
    "quote_ready",
    "slip_rejected",
    "payment_confirmed",
    "dispatched",
    "ready_for_pickup",
  ] as const)("%s has a subject, the order link and no unfilled placeholder", (template) => {
    const mail = renderEmail({ ...base, template }, site);
    expect(mail.subject).toContain("UP-1234");
    expect(mail.text).toContain("https://example.test/track/UP-1234");
    expect(mail.subject + mail.text + mail.html).not.toMatch(/[{}]|undefined|null/);
  });

  it("shows the details of each template", () => {
    expect(renderEmail(base, site).text).toContain("Rs. 1,250.50");
    expect(renderEmail({ ...base, kind: "quote" }, site).text).not.toContain("Rs.");
    expect(renderEmail({ ...base, delivery_fee_pending: true }, site).text).toMatch(
      /Rs\. 1,250\.50.*delivery/,
    );
    // 20:00 UTC is already the next day in Colombo.
    const quote = {
      ...base,
      template: "quote_ready" as const,
      valid_until: "2027-01-01T20:00:00Z",
    };
    expect(renderEmail(quote, site).text).toContain("2 January 2027");
    const rejected = { ...base, template: "slip_rejected" as const, reject_reason: "Too blurry" };
    expect(renderEmail(rejected, site).text).toContain("Too blurry");
    const sent = {
      ...base,
      template: "dispatched" as const,
      courier_name: "Koombiyo",
      tracking_number: "K99",
    };
    expect(renderEmail(sent, site).text).toMatch(/Koombiyo[\s\S]*K99/);
  });

  it("escapes what the customer typed", () => {
    const { html } = renderEmail({ ...base, name: '<img src="x">' }, site);
    expect(html).toContain("&lt;img");
    expect(html).not.toContain("<img");
  });
});

describe("drainOutbox", () => {
  afterEach(() => vi.unstubAllGlobals());
  const config = {
    supabaseUrl: "https://db.test",
    serviceRoleKey: "service",
    resendApiKey: "resend",
    mailFrom: "orders@example.test",
    siteUrl: site,
  };

  it("sends each email once and records every result", async () => {
    const finished: unknown[] = [];
    const keys: (string | null)[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url.endsWith("/claim_outbox")) {
        return Response.json(["a", "b", "c"].map((id) => ({ ...base, id })));
      }
      if (url.endsWith("/finish_outbox")) {
        finished.push(JSON.parse(String(init.body)));
        return new Response(null, { status: 204 });
      }
      const key = new Headers(init.headers).get("idempotency-key");
      keys.push(key);
      if (key === "b") return Response.json({ message: "nimal@example.com" }, { status: 422 });
      if (key === "c") throw new Error("network");
      return Response.json({ id: "x" });
    });
    expect(await drainOutbox(config, 0)).toEqual({ sent: 1, failed: 2 });
    expect(keys).toEqual(["a", "b", "c"]);
    expect(finished).toEqual([
      { p_id: "a", p_error: null },
      { p_id: "b", p_error: "resend_422" },
      { p_id: "c", p_error: "send_failed" },
    ]);
  });

  it("fails the run when the queue cannot be read", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
    await expect(drainOutbox(config, 0)).rejects.toThrow("claim_outbox_500");
  });
});
