import { describe, expect, it } from "vitest";
import { parseServiceConfig } from "./service-config";

describe("parseServiceConfig", () => {
  it("reads option lists, price tables and reload settings", () => {
    const config = parseServiceConfig({
      from_cents: 11000,
      price_unit: "certificate",
      popular: true,
      occasions: ["school", "sports"],
      sizes: ["a4"],
      price_tables: [
        { key: "laminating", rows: [{ label: "A4", cents: 9000 }] },
        { key: "per_certificate", rows: [{ label: "1 – 9 certificates", cents: 15000 }] },
        { key: "empty", rows: [] },
      ],
      providers: ["dialog"],
      preset_amounts_cents: [10000],
    });
    expect(config).toMatchObject({
      fromCents: 11000,
      priceUnit: "certificate",
      popular: true,
      occasions: ["school", "sports"],
      sizes: ["a4"],
      papers: [],
      providers: ["dialog"],
      presetAmountsCents: [10000],
      // Keeps the staff-set order and drops empty tables.
      priceTables: [
        { key: "laminating", rows: [{ label: "A4", cents: 9000 }] },
        { key: "per_certificate", rows: [{ label: "1 – 9 certificates", cents: 15000 }] },
      ],
    });
  });

  it("drops only the malformed fields", () => {
    const config = parseServiceConfig({
      from_cents: "60",
      sizes: ["A5!"],
      papers: ["matte"],
      price_tables: [{ key: "x", rows: [{ label: "", cents: -1 }] }],
      preset_amounts_cents: [1.5],
    });
    expect(config).toMatchObject({
      fromCents: null,
      sizes: [],
      papers: ["matte"],
      priceTables: [],
      presetAmountsCents: [],
    });
  });

  it("handles a config that is not an object", () => {
    expect(parseServiceConfig([])).toMatchObject({ fromCents: null, popular: false, sizes: [] });
    expect(parseServiceConfig(null).priceTables).toEqual([]);
  });
});
