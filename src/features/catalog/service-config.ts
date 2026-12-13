import { z } from "zod";

// services.config is staff-edited JSON (Plan §6: option lists, price hints). Every field is
// read on its own and falls back to empty, so one bad value never hides the whole page.
const slugList = z
  .array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/))
  .catch([])
  .default([]);

const priceRowSchema = z.object({
  label: z.string().min(1),
  cents: z.number().int().nonnegative(),
  unit: z.string().min(1).optional(),
});

const serviceConfigSchema = z.object({
  from_cents: z.number().int().nonnegative().optional().catch(undefined),
  price_unit: z.string().min(1).optional().catch(undefined),
  popular: z.boolean().catch(false).default(false),
  occasions: slugList,
  sizes: slugList,
  papers: slugList,
  finishes: slugList,
  types: slugList,
  providers: slugList,
  preset_amounts_cents: z.array(z.number().int().positive()).catch([]).default([]),
  // An array (jsonb reorders object keys) of { key, rows }; the key picks the heading and
  // note in messages, the array order is the page order.
  price_tables: z
    .array(
      z.object({
        key: z.string().regex(/^[a-z0-9]+(_[a-z0-9]+)*$/),
        rows: z.array(priceRowSchema),
      }),
    )
    .catch([])
    .default([]),
});

export type PriceRow = z.infer<typeof priceRowSchema>;

export type ServiceConfig = {
  fromCents: number | null;
  priceUnit: string | null;
  popular: boolean;
  occasions: string[];
  sizes: string[];
  papers: string[];
  finishes: string[];
  /** Job types on the other-printing page. */
  types: string[];
  /** Mobile reload networks. */
  providers: string[];
  presetAmountsCents: number[];
  priceTables: { key: string; rows: PriceRow[] }[];
};

export function parseServiceConfig(config: unknown): ServiceConfig {
  const parsed = serviceConfigSchema.safeParse(config);
  const c = parsed.success ? parsed.data : serviceConfigSchema.parse({});
  return {
    fromCents: c.from_cents ?? null,
    priceUnit: c.price_unit ?? null,
    popular: c.popular,
    occasions: c.occasions,
    sizes: c.sizes,
    papers: c.papers,
    finishes: c.finishes,
    types: c.types,
    providers: c.providers,
    presetAmountsCents: c.preset_amounts_cents,
    priceTables: c.price_tables.filter((table) => table.rows.length > 0),
  };
}
