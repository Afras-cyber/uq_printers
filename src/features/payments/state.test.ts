import { describe, expect, it } from "vitest";
import { groupAccountNumber, paymentState, showsBankDetails } from "./state";

const base = {
  status: "awaiting_payment" as const,
  paymentMethod: "bank_transfer" as const,
  deliveryFeePending: false,
  canUploadSlip: true,
};

describe("paymentState", () => {
  it("offers the upload whenever the order can take a slip", () => {
    expect(paymentState(base)).toBe("upload");
  });

  it("waits for the courier fee before a transfer", () => {
    expect(
      paymentState({ ...base, status: "received", deliveryFeePending: true, canUploadSlip: false }),
    ).toBe("feePending");
  });

  it("shows a sent slip as being checked", () => {
    expect(paymentState({ ...base, status: "payment_review", canUploadSlip: false })).toBe(
      "received",
    );
  });

  it("covers COD, unaccepted quotes, paid and closed orders", () => {
    const no = { ...base, canUploadSlip: false };
    expect(paymentState({ ...no, paymentMethod: "cod", status: "confirmed" })).toBe("cod");
    expect(paymentState({ ...no, paymentMethod: null, status: "quote_ready" })).toBe("notYet");
    expect(paymentState({ ...no, status: "packing" })).toBe("paid");
    expect(paymentState({ ...no, status: "completed" })).toBe("paid");
    expect(paymentState({ ...no, status: "expired" })).toBe("closed");
    expect(paymentState({ ...no, paymentMethod: null, status: "declined" })).toBe("closed");
  });

  it("shows bank details only while a transfer is to come", () => {
    expect(showsBankDetails("upload")).toBe(true);
    expect(showsBankDetails("feePending")).toBe(true);
    expect(showsBankDetails("received")).toBe(false);
  });
});

describe("groupAccountNumber", () => {
  it("groups long digit-only numbers in fours", () => {
    expect(groupAccountNumber("000000000000")).toBe("0000 0000 0000");
    expect(groupAccountNumber("1234567890")).toBe("1234 5678 90");
  });

  it("leaves other formats alone", () => {
    expect(groupAccountNumber("012-3456-789")).toBe("012-3456-789");
  });
});
