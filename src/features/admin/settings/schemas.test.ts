import { describe, expect, it } from "vitest";
import {
  areaSchema,
  bankSchema,
  closureSchema,
  codFeeSchema,
  freeDeliverySchema,
  hoursSchema,
  shopInfoSchema,
  toShopLocal,
} from "./schemas";

const issues = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.error?.issues.map((issue) => [issue.path.join("."), issue.message]) ?? [];

describe("hoursSchema", () => {
  const day = { weekday: 1, isClosed: false, opens: "08:30", closes: "18:30" };
  it("accepts open days and closed days without times", () => {
    const friday = { weekday: 5, isClosed: true, opens: "", closes: "" };
    expect(hoursSchema.safeParse({ days: [day, friday] }).success).toBe(true);
  });
  it("rejects missing times, closing before opening and a repeated day", () => {
    expect(issues(hoursSchema.safeParse({ days: [{ ...day, opens: "" }] }))).toEqual([
      ["days.0", "timeRequired"],
    ]);
    expect(issues(hoursSchema.safeParse({ days: [{ ...day, closes: "08:30" }] }))).toEqual([
      ["days.0", "closeBeforeOpen"],
    ]);
    expect(hoursSchema.safeParse({ days: [day, day] }).success).toBe(false);
  });
});

describe("closureSchema", () => {
  it("needs a real date and a reason", () => {
    const poya = { date: "2027-01-22", kind: "poya", reason: " Poya day " };
    expect(closureSchema.parse(poya).reason).toBe("Poya day");
    expect(issues(closureSchema.safeParse({ ...poya, date: "2027-02-30" }))).toEqual([
      ["date", "dateInvalid"],
    ]);
    expect(issues(closureSchema.safeParse({ ...poya, reason: " " }))).toEqual([
      ["reason", "required"],
    ]);
  });
});

describe("delivery schemas", () => {
  const cod = { enabled: true, amount: "100", waiveAbove: "", waivedWithFreeDelivery: false };
  it("turns the COD charge into cents; on needs an amount above zero", () => {
    expect(codFeeSchema.parse({ ...cod, waiveAbove: "5,000" })).toMatchObject({
      amount: 10_000,
      waiveAbove: 500_000,
    });
    expect(codFeeSchema.parse(cod).waiveAbove).toBeNull();
    expect(issues(codFeeSchema.safeParse({ ...cod, amount: "0" }))).toEqual([
      ["amount", "amountPositive"],
    ]);
    expect(codFeeSchema.safeParse({ ...cod, enabled: false, amount: "0" }).success).toBe(true);
  });

  const free = {
    enabled: true,
    minSubtotal: "",
    startsAt: "2027-01-01T09:00",
    endsAt: "",
    localDelivery: true,
    courier: false,
    banner: "",
  };
  it("reads the free delivery window as Colombo time", () => {
    const { startsAt, endsAt } = freeDeliverySchema.parse(free);
    expect(startsAt).toBe("2027-01-01T09:00:00+05:30");
    expect(toShopLocal(startsAt!)).toBe(free.startsAt);
    expect(endsAt).toBeNull();
  });
  it("rejects a window that ends first and a switch that covers nothing", () => {
    expect(issues(freeDeliverySchema.safeParse({ ...free, endsAt: free.startsAt }))).toEqual([
      ["endsAt", "endBeforeStart"],
    ]);
    expect(issues(freeDeliverySchema.safeParse({ ...free, localDelivery: false }))).toEqual([
      ["localDelivery", "fulfilmentRequired"],
    ]);
  });

  it("clears COD and fees on a courier area", () => {
    const area = {
      name: "Colombo",
      localDelivery: false,
      codAllowed: true,
      fee: "150",
      codFee: "50",
      freeDeliveryEligible: true,
      sort: "3",
      isActive: true,
    };
    expect(areaSchema.parse(area)).toMatchObject({ codAllowed: false, fee: 0, codFee: null });
    expect(areaSchema.parse({ ...area, localDelivery: true })).toMatchObject({
      codAllowed: true,
      fee: 15_000,
      codFee: 5_000,
      sort: 3,
    });
  });
});

describe("owner schemas", () => {
  const info = {
    name: "Unique Printers",
    phone: "077 123 4567",
    whatsapp: "",
    email: "",
    address: "",
    reloadMin: "50",
    reloadMax: "5000",
    quoteValidDays: "7",
    unpaidExpiryDays: "3",
    retentionYears: "3",
  };
  it("normalises phones and empty fields", () => {
    expect(shopInfoSchema.parse(info)).toMatchObject({
      phone: "+94771234567",
      whatsapp: null,
      email: null,
      address: null,
      reloadMin: 5_000,
      quoteValidDays: 7,
    });
  });
  it("rejects bad phones, part-rupee reloads, max below min and zero periods", () => {
    expect(issues(shopInfoSchema.safeParse({ ...info, phone: "123" }))).toEqual([
      ["phone", "phoneInvalid"],
    ]);
    expect(issues(shopInfoSchema.safeParse({ ...info, reloadMin: "50.50" }))).toEqual([
      ["reloadMin", "wholeRupees"],
    ]);
    expect(issues(shopInfoSchema.safeParse({ ...info, reloadMax: "20" }))).toEqual([
      ["reloadMax", "maxBelowMin"],
    ]);
    expect(issues(shopInfoSchema.safeParse({ ...info, unpaidExpiryDays: "0" }))).toEqual([
      ["unpaidExpiryDays", "numberInvalid"],
    ]);
  });
  it("checks the account number", () => {
    const bank = { bankName: "BOC", branch: "", accountName: "UP", accountNumber: "0012 345-678" };
    expect(bankSchema.parse(bank).branch).toBeNull();
    expect(issues(bankSchema.safeParse({ ...bank, accountNumber: "12a45678" }))).toEqual([
      ["accountNumber", "accountInvalid"],
    ]);
  });
});
