import { describe, expect, it } from "vitest";
import { customersCsv, safeText, type CustomerCsvRow } from "./csv";
import {
  customerFiltersToSearch,
  EMPTY_CUSTOMER_FILTERS,
  parseCustomerFilters,
  segmentsOf,
  sortsFor,
} from "./filters";
import { blockSchema, normalizeTags, tagsSchema, whatsappSchema } from "./schemas";

const id = "00000000-0000-4000-8000-000000000001";
const now = new Date("2026-12-24T06:00:00Z");

describe("customer filters", () => {
  it("reads the URL and drops unknown values", () => {
    expect(
      parseCustomerFilters({ q: "  Nimal ", segment: "vip", sort: "orders" }, "staff"),
    ).toEqual({ q: "Nimal", segment: "vip", sort: "orders", limit: 25 });
    expect(parseCustomerFilters({ segment: "nope", limit: "9999" }, "owner")).toEqual({
      ...EMPTY_CUSTOMER_FILTERS,
      limit: 500,
    });
  });

  it("keeps the spend sort for owner and manager only (§11.3a)", () => {
    expect(parseCustomerFilters({ sort: "spend" }, "manager").sort).toBe("spend");
    expect(parseCustomerFilters({ sort: "spend" }, "staff").sort).toBe("last");
    expect(sortsFor("staff")).toEqual(["last", "orders"]);
    expect(sortsFor("owner")).toEqual(["last", "orders", "spend"]);
  });

  it("writes short links", () => {
    expect(customerFiltersToSearch(EMPTY_CUSTOMER_FILTERS)).toBe("");
    expect(customerFiltersToSearch({ q: "077", segment: "lapsed", sort: "spend", limit: 50 })).toBe(
      "?q=077&segment=lapsed&sort=spend&limit=50",
    );
  });

  it("finds every segment a customer is in", () => {
    const base = {
      orders_count: 1,
      last_order_at: "2026-12-20T00:00:00Z",
      tags: [],
      is_blocked: false,
    };
    expect(segmentsOf(base, now)).toEqual(["new"]);
    expect(
      segmentsOf(
        { orders_count: 3, last_order_at: "2026-08-01T00:00:00Z", tags: ["vip"], is_blocked: true },
        now,
      ),
    ).toEqual(["blocked", "vip", "repeat", "lapsed"]);
    // 90 days exactly is not lapsed yet.
    expect(segmentsOf({ ...base, last_order_at: "2026-09-25T06:00:00Z" }, now)).toEqual(["new"]);
  });
});

describe("customer schemas", () => {
  it("normalises tags", () => {
    expect(normalizeTags([" VIP ", "vip", "Sunday School", "--", "a/b"])).toEqual([
      "vip",
      "sunday-school",
      "ab",
    ]);
    const parsed = tagsSchema.safeParse({ customerId: id, tags: ["Church", "church"] });
    expect(parsed.success && parsed.data.tags).toEqual(["church"]);
  });

  it("limits tags to 10 of up to 24 characters", () => {
    const many = Array.from({ length: 11 }, (_, i) => `tag${i}`);
    expect(tagsSchema.safeParse({ customerId: id, tags: many }).success).toBe(false);
    expect(tagsSchema.safeParse({ customerId: id, tags: ["x".repeat(25)] }).success).toBe(false);
  });

  it("needs a reason to block, not to unblock", () => {
    expect(blockSchema.safeParse({ customerId: id, blocked: true }).success).toBe(false);
    expect(
      blockSchema.safeParse({ customerId: id, blocked: true, reason: "Fake orders" }).success,
    ).toBe(true);
    expect(blockSchema.safeParse({ customerId: id, blocked: false }).success).toBe(true);
  });

  it("normalises a WhatsApp number; empty clears it", () => {
    const set = whatsappSchema.safeParse({ customerId: id, phone: "077 123 4567" });
    expect(set.success && set.data.phone).toBe("+94771234567");
    const clear = whatsappSchema.safeParse({ customerId: id, phone: "" });
    expect(clear.success && clear.data.phone).toBeNull();
    expect(whatsappSchema.safeParse({ customerId: id, phone: "12" }).success).toBe(false);
  });
});

describe("customer CSV", () => {
  const row: CustomerCsvRow = {
    name: '=HYPERLINK("x")',
    phone_e164: "+94771234567",
    whatsapp_phone: null,
    email: "nimal@example.com",
    orders_count: 3,
    completed_orders_count: 2,
    cancelled_orders_count: 1,
    lifetime_spend_cents: 125050,
    largest_order_cents: 100000,
    first_order_at: "2026-01-01T20:00:00Z",
    last_order_at: "2026-12-23T20:00:00Z",
    tags: ["vip", "school"],
    marketing_opt_in: false,
    is_blocked: false,
  };

  it("neutralises formulas in typed text", () => {
    expect(safeText("=1+1")).toBe("'=1+1");
    expect(safeText("@cmd")).toBe("'@cmd");
    expect(safeText("Nimal")).toBe("Nimal");
    expect(safeText(null)).toBe("");
  });

  it("writes UTF-8 with BOM, Colombo dates and rupees", () => {
    const file = customersCsv([row], true, "2026-12-24");
    expect(file.name).toBe("customers-2026-12-24.csv");
    expect(file.download.startsWith("\uFEFF")).toBe(true);
    const [header, line] = file.body.split("\r\n");
    expect(header).toContain('"Lifetime spend (LKR)"');
    expect(line).toBe(
      '"\'=HYPERLINK(""x"")","+94771234567","","nimal@example.com","3","2","1","1250.50","1000.00","2026-01-02","2026-12-24","vip school","no","no"',
    );
  });

  it("leaves spend out when asked", () => {
    const file = customersCsv([row], false, "2026-12-24");
    expect(file.body).not.toContain("spend");
    expect(file.body).not.toContain("1250.50");
  });
});
