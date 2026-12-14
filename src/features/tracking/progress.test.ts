import { describe, expect, it } from "vitest";
import { buildProgress } from "./progress";

const at = (n: number) => `2026-12-1${n}T05:00:00Z`;

describe("buildProgress", () => {
  it("quote waiting for approval: received done, quote ready current, the rest to come", () => {
    const steps = buildProgress({
      kind: "quote",
      paymentMethod: null,
      status: "quote_ready",
      events: [
        { status: "received", at: at(1) },
        { status: "quote_ready", at: at(2) },
      ],
    });
    expect(steps.map((s) => [s.key, s.state, s.at])).toEqual([
      ["requestReceived", "done", at(1)],
      ["quoteReady", "current", at(2)],
      ["quoteAccepted", "todo", null],
      ["printing", "todo", null],
      ["readyOrDispatched", "todo", null],
      ["completed", "todo", null],
    ]);
  });

  it("bank-transfer shop order groups the payment statuses into one step", () => {
    const steps = buildProgress({
      kind: "shop",
      paymentMethod: "bank_transfer",
      status: "payment_review",
      events: [
        { status: "received", at: at(1) },
        { status: "awaiting_payment", at: at(1) },
        { status: "payment_review", at: at(3) },
      ],
    });
    expect(steps.map((s) => [s.key, s.state, s.at])).toEqual([
      ["orderReceived", "done", at(1)],
      ["payment", "current", at(1)],
      ["packing", "todo", null],
      ["readyOrDispatched", "todo", null],
      ["completed", "todo", null],
    ]);
  });

  it("COD shop order has a confirmed step instead of payment; completed marks all done", () => {
    const steps = buildProgress({
      kind: "shop",
      paymentMethod: "cod",
      status: "completed",
      events: [
        { status: "received", at: at(1) },
        { status: "confirmed", at: at(1) },
        { status: "packing", at: at(2) },
        { status: "ready", at: at(3) },
        { status: "completed", at: at(4) },
      ],
    });
    expect(steps.map((s) => s.key)).toEqual([
      "orderReceived",
      "confirmed",
      "packing",
      "readyOrDispatched",
      "completed",
    ]);
    expect(steps.every((s) => s.state === "done")).toBe(true);
  });

  it("a cancelled order keeps only the steps it reached", () => {
    const steps = buildProgress({
      kind: "reload",
      paymentMethod: "bank_transfer",
      status: "cancelled",
      events: [
        { status: "received", at: at(1) },
        { status: "awaiting_payment", at: at(1) },
        { status: "cancelled", at: at(2) },
      ],
    });
    expect(steps).toEqual([
      { key: "requestReceived", state: "done", at: at(1) },
      { key: "payment", state: "done", at: at(1) },
    ]);
  });
});
