import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type DeliveryArea = {
  id: string;
  name: string;
  /** true: our own delivery (fee below); false: courier, fee confirmed by staff. */
  localDelivery: boolean;
  codAllowed: boolean;
  feeCents: number;
};

export type ConfirmedOrder = {
  code: string;
  status: Enums["order_status"];
  fulfilment: Enums["fulfilment"];
  paymentMethod: Enums["payment_method"];
  /** E.164; shown back to the customer as the second half of their tracking details. */
  phone: string;
  areaName: string | null;
  items: { name: string; qty: number; lineTotalCents: number }[];
  subtotalCents: number;
  discountCents: number;
  deliveryFeeCents: number;
  deliveryFeePending: boolean;
  codFeeCents: number;
  totalCents: number;
};

/** What `placeShopOrder` returns to the browser. */
export type PlacedOrder = { code: string };
