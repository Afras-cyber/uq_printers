import type { OrderStatus, OrderView } from "./view";

/** One row of the progress timeline (Track order frames). Labels are `tracking.steps.<key>`. */
export type ProgressStep = {
  key: string;
  state: "done" | "current" | "todo";
  /** When the order first reached this step. */
  at: string | null;
};

type StepDef = { key: string; statuses: OrderStatus[] };

// Each step covers the statuses that belong to it (Plan §8.2 paths).
function stepsFor(order: Pick<OrderView, "kind" | "paymentMethod">): StepDef[] {
  const finish: StepDef[] = [
    { key: "readyOrDispatched", statuses: ["ready", "dispatched"] },
    { key: "completed", statuses: ["delivered", "completed"] },
  ];
  if (order.kind === "reload") {
    return [
      { key: "requestReceived", statuses: ["received"] },
      { key: "payment", statuses: ["awaiting_payment", "payment_review", "payment_confirmed"] },
      { key: "reloaded", statuses: ["completed"] },
    ];
  }
  if (order.kind === "quote") {
    return [
      { key: "requestReceived", statuses: ["received"] },
      { key: "quoteReady", statuses: ["quote_ready"] },
      {
        key: "quoteAccepted",
        statuses: [
          "quote_accepted",
          "awaiting_payment",
          "payment_review",
          "payment_confirmed",
          "confirmed",
        ],
      },
      { key: "printing", statuses: ["proofing", "printing", "packing"] },
      ...finish,
    ];
  }
  return [
    { key: "orderReceived", statuses: ["received"] },
    order.paymentMethod === "cod"
      ? { key: "confirmed", statuses: ["confirmed"] }
      : { key: "payment", statuses: ["awaiting_payment", "payment_review", "payment_confirmed"] },
    { key: "packing", statuses: ["packing"] },
    ...finish,
  ];
}

/**
 * Timeline rows for an open order: steps before the current status are done (with the time
 * the order first reached them), the current one is highlighted, the rest are to come.
 * Closed orders (cancelled, declined, expired) keep only the steps they reached.
 */
export function buildProgress(
  order: Pick<OrderView, "kind" | "paymentMethod" | "status" | "events">,
): ProgressStep[] {
  const steps = stepsFor(order);
  const firstAt = (def: StepDef) =>
    order.events.find((e) => def.statuses.includes(e.status))?.at ?? null;
  const currentIndex = steps.findIndex((s) => s.statuses.includes(order.status));

  if (currentIndex === -1) {
    // Cancelled / declined / expired: show what happened before it stopped.
    return steps.flatMap((def) => {
      const at = firstAt(def);
      return at ? [{ key: def.key, state: "done" as const, at }] : [];
    });
  }
  return steps.map((def, i) => ({
    key: def.key,
    state:
      i < currentIndex || order.status === "completed"
        ? "done"
        : i === currentIndex
          ? "current"
          : "todo",
    at: i <= currentIndex ? firstAt(def) : null,
  }));
}
