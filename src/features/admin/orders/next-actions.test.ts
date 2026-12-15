import { describe, expect, it } from "vitest";
import {
  feeControls,
  feesEditable,
  orderActions,
  primaryAction,
  type ActionableOrder,
  type TransitionRule,
} from "./next-actions";

const ALL = ["owner", "manager", "staff"] as const;
const MGR = ["owner", "manager"] as const;
const rule = (
  to: TransitionRule["to"],
  roles: readonly ("owner" | "manager" | "staff")[] = ALL,
) => ({
  to,
  allowedRoles: [...roles],
});

const order = (over: Partial<ActionableOrder> = {}): ActionableOrder => ({
  kind: "shop",
  status: "received",
  paymentMethod: "bank_transfer",
  fulfilment: "pickup",
  deliveryFeePending: false,
  ...over,
});

describe("orderActions", () => {
  it("hides moves owned by other screens and the payment matrix", () => {
    const rules = [
      rule("awaiting_payment"),
      rule("confirmed"),
      rule("cancelled"),
      rule("expired", []),
    ];
    expect(orderActions(order(), rules, "staff")).toEqual([
      { type: "advance", to: "awaiting_payment" },
      { type: "cancel" },
    ]);
    expect(orderActions(order({ paymentMethod: "cod" }), rules, "staff")).toEqual([
      { type: "advance", to: "confirmed" },
      { type: "cancel" },
    ]);
    // A courier fee still to confirm blocks asking for payment.
    expect(orderActions(order({ deliveryFeePending: true }), rules, "staff")).toEqual([
      { type: "cancel" },
    ]);
  });

  it("leaves slip decisions to the payment card and quotes to send_quote", () => {
    const review = order({ status: "payment_review" });
    expect(
      orderActions(
        review,
        [rule("payment_confirmed"), rule("awaiting_payment"), rule("cancelled")],
        "staff",
      ),
    ).toEqual([]);
    const quote = order({ kind: "quote", paymentMethod: null });
    expect(
      orderActions(quote, [rule("quote_ready"), rule("declined"), rule("cancelled")], "staff"),
    ).toEqual([{ type: "cancel" }, { type: "decline" }]);
  });

  it("respects the role column (late cancels are manager+)", () => {
    const packing = order({ status: "packing" });
    const rules = [rule("ready"), rule("dispatched"), rule("cancelled", MGR)];
    expect(orderActions(packing, rules, "staff")).toEqual([
      { type: "advance", to: "ready" },
      { type: "dispatch" },
    ]);
    expect(orderActions(packing, rules, "manager")).toContainEqual({ type: "cancel" });
  });
});

describe("primaryAction", () => {
  const rules = [rule("ready"), rule("dispatched"), rule("cancelled", MGR)];
  it("picks ready for pickup and dispatch for delivery", () => {
    const pickup = order({ status: "packing" });
    expect(primaryAction(pickup, orderActions(pickup, rules, "owner"))).toEqual({
      type: "advance",
      to: "ready",
    });
    const courier = order({ status: "packing", fulfilment: "courier" });
    expect(primaryAction(courier, orderActions(courier, rules, "owner"))).toEqual({
      type: "dispatch",
    });
  });

  it("never makes a cancel the primary step", () => {
    expect(primaryAction(order(), [{ type: "cancel" }])).toBeNull();
  });
});

describe("fees", () => {
  it("are editable until paid against, COD until closed, never on reloads", () => {
    expect(feesEditable(order({ status: "awaiting_payment" }))).toBe(true);
    expect(feesEditable(order({ status: "payment_review" }))).toBe(false);
    expect(feesEditable(order({ status: "packing", paymentMethod: "cod" }))).toBe(true);
    expect(feesEditable(order({ status: "completed", paymentMethod: "cod" }))).toBe(false);
    expect(feesEditable(order({ kind: "reload", status: "awaiting_payment" }))).toBe(false);
  });

  it("courier fee for any staff while pending; changes for managers", () => {
    const pending = order({ fulfilment: "courier", deliveryFeePending: true });
    expect(feeControls(pending, "staff")).toEqual({ courierFee: true, changeFees: false });
    expect(feeControls(pending, "manager")).toEqual({ courierFee: true, changeFees: true });
    expect(feeControls(order({ status: "payment_review" }), "owner")).toEqual({
      courierFee: false,
      changeFees: false,
    });
  });
});
