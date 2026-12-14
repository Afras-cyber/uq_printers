import { describe, expect, it } from "vitest";
import { attachPaymentSlipSchema } from "./schemas";

const SLIP = "slip/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.png";

describe("attachPaymentSlipSchema", () => {
  it("accepts a slip upload and normalises the order code", () => {
    expect(attachPaymentSlipSchema.parse({ code: "up 1043", fileId: SLIP })).toEqual({
      code: "UP-1043",
      fileId: SLIP,
    });
  });

  it("asks for the slip when none was uploaded", () => {
    const res = attachPaymentSlipSchema.safeParse({ code: "UP-1043" });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0]?.message).toBe("slipRequired");
  });

  it("rejects print uploads and made-up paths", () => {
    for (const fileId of [
      "print/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf",
      "slip/../../orders/x.png",
    ]) {
      expect(attachPaymentSlipSchema.safeParse({ code: "UP-1043", fileId }).success).toBe(false);
    }
  });
});
