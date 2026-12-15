import { roleAtLeast, type StaffRole } from "@/features/admin/auth/rules";
import {
  ORDER_STATUSES,
  type Fulfilment,
  type OrderKind,
  type OrderStatus,
  type PaymentMethod,
} from "./filters";

/** The parts of an order that decide what staff can do next. */
export type ActionableOrder = {
  kind: OrderKind;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  fulfilment: Fulfilment | null;
  deliveryFeePending: boolean;
};

/** One row of `order_transitions` for this order's kind and current status. */
export type TransitionRule = { to: OrderStatus; allowedRoles: StaffRole[] };

/** Allowed moves by kind and current status (staff can read order_transitions). */
export type TransitionTable = Record<string, TransitionRule[]>;
export const transitionKey = (kind: string, status: string) => `${kind}:${status}`;

export type OrderAction =
  | { type: "advance"; to: OrderStatus }
  | { type: "dispatch" }
  | { type: "cancel" }
  | { type: "decline" };

// Moves that belong to their own screen or RPC (S10.1 set_order_status refuses the first
// three): quote_ready → send_quote, payment_review → customer slip, expired → system job.
// quote_accepted is the customer's step: accepting also chooses how to pay.
const NOT_HERE: OrderStatus[] = ["quote_ready", "payment_review", "expired", "quote_accepted"];

/**
 * The status buttons for one order, mirroring `set_order_status` (the database re-checks
 * everything). Slip decisions are on the payment card (review_payment), not here.
 */
export function orderActions(
  order: ActionableOrder,
  rules: TransitionRule[],
  role: StaffRole,
): OrderAction[] {
  const actions: OrderAction[] = [];
  for (const rule of [...rules].sort(
    (a, b) => ORDER_STATUSES.indexOf(a.to) - ORDER_STATUSES.indexOf(b.to),
  )) {
    if (!rule.allowedRoles.includes(role) || NOT_HERE.includes(rule.to)) continue;
    if (order.status === "payment_review") continue;
    if (
      rule.to === "awaiting_payment" &&
      (order.paymentMethod !== "bank_transfer" || order.deliveryFeePending)
    ) {
      continue;
    }
    if (rule.to === "confirmed" && order.paymentMethod !== "cod") continue;

    if (rule.to === "cancelled") actions.push({ type: "cancel" });
    else if (rule.to === "declined") actions.push({ type: "decline" });
    else if (rule.to === "dispatched") actions.push({ type: "dispatch" });
    else actions.push({ type: "advance", to: rule.to });
  }
  return actions;
}

/** The main "next step" button: forward moves only, and ready vs dispatched by fulfilment. */
export function primaryAction(order: ActionableOrder, actions: OrderAction[]): OrderAction | null {
  const forward = actions.filter((a) => a.type === "advance" || a.type === "dispatch");
  if (forward.length <= 1) return forward[0] ?? null;
  const wantsDispatch = order.fulfilment !== null && order.fulfilment !== "pickup";
  return (
    forward.find((a) => (wantsDispatch ? a.type === "dispatch" : a.type === "advance")) ??
    forward[0]
  );
}

/** Mirrors `fees_editable`: before the customer pays against the total (COD: until closed). */
export function feesEditable(order: ActionableOrder): boolean {
  if (order.kind === "reload") return false;
  if (["received", "quote_ready", "quote_accepted", "awaiting_payment"].includes(order.status)) {
    return true;
  }
  return (
    order.paymentMethod === "cod" &&
    !["completed", "cancelled", "declined", "expired"].includes(order.status)
  );
}

/** Which fee controls to show: any staff enters a pending courier fee; managers change fees. */
export function feeControls(order: ActionableOrder, role: StaffRole) {
  const editable = feesEditable(order);
  return {
    courierFee: editable && order.deliveryFeePending,
    changeFees: editable && roleAtLeast(role, "manager"),
  };
}

/** Orders that are finished: no next step, shown greyed in lists. */
export function isClosed(status: OrderStatus): boolean {
  return ["completed", "cancelled", "declined", "expired"].includes(status);
}

/** An `orders` row (list or detail) as the action rules need it. */
export function toActionable(row: {
  kind: OrderKind;
  status: OrderStatus;
  payment_method: PaymentMethod | null;
  fulfilment: Fulfilment | null;
  delivery_fee_pending: boolean;
}): ActionableOrder {
  return {
    kind: row.kind,
    status: row.status,
    paymentMethod: row.payment_method,
    fulfilment: row.fulfilment,
    deliveryFeePending: row.delivery_fee_pending,
  };
}
