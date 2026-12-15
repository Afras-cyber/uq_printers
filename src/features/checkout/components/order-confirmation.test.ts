import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/cookies", () => ({ hasOrderAccess: vi.fn() }));
vi.mock("../queries", () => ({ getConfirmedOrder: vi.fn() }));

const { nextSteps } = await import("./order-confirmation");

describe("nextSteps", () => {
  it("COD: confirm, then deliver or collect, then track", () => {
    const local = {
      paymentMethod: "cod",
      fulfilment: "local_delivery",
      deliveryFeePending: false,
    } as const;
    expect(nextSteps(local)).toEqual(["confirm", "deliverCod", "track"]);
    expect(nextSteps({ ...local, fulfilment: "pickup" })).toEqual([
      "confirm",
      "pickupCod",
      "track",
    ]);
  });

  it("bank transfer: pay first, or wait for the courier fee before paying", () => {
    const bank = {
      paymentMethod: "bank_transfer",
      fulfilment: "pickup",
      deliveryFeePending: false,
    } as const;
    expect(nextSteps(bank)).toEqual(["payBank", "confirm", "track"]);
    expect(nextSteps({ ...bank, fulfilment: "courier", deliveryFeePending: true })).toEqual([
      "courierFee",
      "payBankAfterFee",
      "track",
    ]);
  });
});
