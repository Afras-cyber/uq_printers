import { describe, expect, it } from "vitest";
import { checkoutFormSchema, PICKUP, placeShopOrderSchema } from "./schemas";

const AREA = "33333333-3333-4333-8333-333333333333";
const PRODUCT = "11111111-1111-4111-8111-111111111111";
const form = {
  name: "  Nimal Perera ",
  phone: "077 123 4567",
  email: "",
  address: "12 Main St",
  town: "Avissawella",
  delivery: AREA,
  paymentMethod: "cod",
  notes: "",
  marketingOptIn: false,
};

function issues(value: unknown) {
  const result = checkoutFormSchema.safeParse(value);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
}

describe("checkoutFormSchema", () => {
  it("normalises name, phone and empty optionals", () => {
    expect(checkoutFormSchema.parse(form)).toEqual({
      name: "Nimal Perera",
      phone: "+94771234567",
      address: "12 Main St",
      town: "Avissawella",
      delivery: AREA,
      paymentMethod: "cod",
      marketingOptIn: false,
    });
  });

  it("needs an address and town for delivery but not for pickup", () => {
    expect(issues({ ...form, address: " ", town: "" })).toEqual({
      address: "addressRequired",
      town: "townRequired",
    });
    expect(issues({ ...form, address: "", town: "", delivery: PICKUP })).toEqual({});
  });

  it("reports missing choices and bad contact details with message keys", () => {
    expect(
      issues({
        ...form,
        name: "A",
        phone: "123",
        email: "nope",
        delivery: undefined,
        paymentMethod: undefined,
      }),
    ).toEqual({
      name: "nameRequired",
      phone: "phoneInvalid",
      email: "emailInvalid",
      delivery: "deliveryRequired",
      paymentMethod: "paymentRequired",
    });
  });
});

describe("placeShopOrderSchema", () => {
  const order = {
    ...form,
    items: [{ productId: PRODUCT, qty: 2 }],
    idempotencyKey: "0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab",
    turnstileToken: "token",
  };

  it("keeps only ids and quantities from the cart", () => {
    const parsed = placeShopOrderSchema.parse({
      ...order,
      items: [{ productId: PRODUCT, qty: 2, priceCents: 1 }],
      totalCents: 1,
    });
    expect(parsed.items).toEqual([{ productId: PRODUCT, qty: 2 }]);
    expect(parsed).not.toHaveProperty("totalCents");
  });

  it("rejects a filled honeypot, a missing bot token and an empty cart", () => {
    expect(placeShopOrderSchema.safeParse({ ...order, company: "Acme" }).success).toBe(false);
    expect(placeShopOrderSchema.safeParse({ ...order, turnstileToken: "" }).success).toBe(false);
    expect(placeShopOrderSchema.safeParse({ ...order, items: [] }).success).toBe(false);
  });
});
