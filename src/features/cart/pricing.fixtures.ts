// preview_totals jsonb as the RPC returns it, for tests.
export const A = "11111111-1111-4111-8111-111111111111";
export const B = "22222222-2222-4222-8222-222222222222";

export function rpcPricing(overrides: Record<string, unknown> = {}) {
  return {
    lines: [
      {
        product_id: A,
        name: "A4 Exercise Book",
        unit_price_cents: 18000,
        qty: 2,
        line_total_cents: 36000,
        stock_qty: 10,
        in_stock: true,
      },
    ],
    unavailable_product_ids: [],
    subtotal_cents: 36000,
    discount_cents: 7200,
    delivery_fee_cents: 0,
    delivery_fee_pending: false,
    cod_fee_cents: 0,
    total_cents: 28800,
    offer: { id: B, title: "20% off books", kind: "percent", value: 20, via_coupon: false },
    coupon: null,
    free_delivery: null,
    cod_fee_waived: null,
    ...overrides,
  };
}
