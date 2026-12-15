/** What a Realtime change means for staff (Plan §11.4). Pure, so it is unit-tested. */
export type StaffEvent =
  | { type: "newOrder"; code: string; kind: string }
  | { type: "newSlip"; orderId: string }
  | { type: "changed" };

type Change = {
  table: string;
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: Record<string, unknown>;
  old: Record<string, unknown>;
};

export function toStaffEvent(change: Change): StaffEvent {
  const row = change.new;
  if (change.table === "orders" && change.eventType === "INSERT" && typeof row.code === "string") {
    return { type: "newOrder", code: row.code, kind: String(row.kind ?? "shop") };
  }
  // A customer's slip moves its payment to slip_uploaded. `old` only carries the key unless
  // the table has REPLICA IDENTITY FULL, so a re-sent update of the same status may toast twice;
  // the status check keeps reviews (confirmed/rejected) quiet.
  if (
    change.table === "payments" &&
    change.eventType === "UPDATE" &&
    row.status === "slip_uploaded" &&
    change.old.status !== "slip_uploaded" &&
    typeof row.order_id === "string"
  ) {
    return { type: "newSlip", orderId: row.order_id };
  }
  return { type: "changed" };
}

/** Polling interval while the socket is down (Plan §11.4). */
export const FALLBACK_POLL_MS = 30_000;
/** Bursts of changes (a checkout writes several rows) become one refresh. */
export const REFRESH_DEBOUNCE_MS = 800;
export const CHIME_KEY = "up-admin-chime";
