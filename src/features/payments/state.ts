import type { OrderView } from "@/features/tracking/view";

/** What /order/[code]/payment offers for an order. */
export type PaymentState =
  | "upload" // bank transfer, waiting for (another) slip
  | "feePending" // courier fee not set yet: no total to transfer
  | "received" // slip sent, staff are checking it
  | "paid"
  | "cod"
  | "notYet" // quote not accepted, so no payment method yet
  | "closed";

export function paymentState(
  order: Pick<OrderView, "status" | "paymentMethod" | "deliveryFeePending" | "canUploadSlip">,
): PaymentState {
  if (order.canUploadSlip) return "upload";
  if (["cancelled", "declined", "expired"].includes(order.status)) return "closed";
  if (order.paymentMethod === null) return "notYet";
  if (order.paymentMethod === "cod") return "cod";
  if (order.status === "payment_review") return "received";
  if (order.deliveryFeePending) return "feePending";
  return "paid";
}

/** Bank details are only worth showing while a transfer is still to come. */
export const showsBankDetails = (state: PaymentState) =>
  state === "upload" || state === "feePending";

/** "000000000000" → "0000 0000 0000"; other formats are left as entered. */
export function groupAccountNumber(value: string): string {
  return /^\d{8,}$/.test(value) ? value.replace(/(\d{4})(?=\d)/g, "$1 ") : value;
}
