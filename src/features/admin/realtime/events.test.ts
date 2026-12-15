import { describe, expect, it } from "vitest";
import { toStaffEvent } from "./events";

const change = (
  table: string,
  eventType: "INSERT" | "UPDATE",
  row: Record<string, unknown>,
  old: Record<string, unknown> = {},
) => ({ table, eventType, new: row, old });

describe("toStaffEvent", () => {
  it("announces new orders with their code", () => {
    expect(toStaffEvent(change("orders", "INSERT", { code: "UP-1001", kind: "quote" }))).toEqual({
      type: "newOrder",
      code: "UP-1001",
      kind: "quote",
    });
  });

  it("announces a slip when a payment moves to slip_uploaded", () => {
    const row = { order_id: "o1", status: "slip_uploaded" };
    expect(toStaffEvent(change("payments", "UPDATE", row, { id: "p1" }))).toEqual({
      type: "newSlip",
      orderId: "o1",
    });
    expect(toStaffEvent(change("payments", "UPDATE", row, { status: "slip_uploaded" }))).toEqual({
      type: "changed",
    });
  });

  it("treats status moves and reviews as quiet refreshes", () => {
    expect(toStaffEvent(change("orders", "UPDATE", { code: "UP-1", status: "packing" }))).toEqual({
      type: "changed",
    });
    expect(
      toStaffEvent(change("payments", "UPDATE", { order_id: "o1", status: "confirmed" })),
    ).toEqual({ type: "changed" });
  });
});
