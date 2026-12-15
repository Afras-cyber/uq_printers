import { describe, expect, it } from "vitest";
import { localBusinessJsonLd } from "./json-ld";
import type { ShopInfo } from "./types";

const info: ShopInfo = {
  name: "Unique Printers",
  phone: "+94770000000",
  whatsappNumber: null,
  email: null,
  address: "Main Street, Avissawella",
  courierFeeHint: null,
  quoteValidDays: 7,
  unpaidExpiryDays: 3,
  customerRetentionYears: 3,
  reloadMinCents: 5000,
  reloadMaxCents: 500000,
  hours: Array.from({ length: 7 }, (_, weekday) =>
    weekday === 5
      ? { weekday, isClosed: true, opens: null, closes: null }
      : weekday === 0
        ? { weekday, isClosed: false, opens: "09:00", closes: "13:00" }
        : { weekday, isClosed: false, opens: "08:30", closes: "18:30" },
  ),
  upcomingClosures: [{ date: "2026-12-23", reason: "Poya day", kind: "poya" }],
};

describe("localBusinessJsonLd", () => {
  it("groups days with the same hours and lists closures as special hours", () => {
    const ld = localBusinessJsonLd(info);
    expect(ld).toMatchObject({
      "@type": "Store",
      name: "Unique Printers",
      telephone: "+94770000000",
    });
    expect(ld).not.toHaveProperty("email");
    expect(ld.openingHoursSpecification).toEqual([
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Sunday"],
        opens: "09:00",
        closes: "13:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Saturday"],
        opens: "08:30",
        closes: "18:30",
      },
    ]);
    expect(ld.specialOpeningHoursSpecification).toEqual([
      {
        "@type": "OpeningHoursSpecification",
        validFrom: "2026-12-23",
        validThrough: "2026-12-23",
        opens: "00:00",
        closes: "00:00",
      },
    ]);
  });
});
