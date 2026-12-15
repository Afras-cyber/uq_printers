import type { LowStockItem, RevenueTotal } from "./metrics";

export type CounterKey =
  | "newOrders"
  | "quotesToPrice"
  | "paymentsToReview"
  | "awaitingPayment"
  | "readyForPickup"
  | "placedToday";

export type DashboardCounter = { key: CounterKey; count: number; href: string };

export type QuickToggleKey = "emergencyClosed" | "freeDelivery" | "codFee";

export type QuickToggles = Record<QuickToggleKey, boolean> & { codFeeCents: number };

export type DashboardData = {
  counters: DashboardCounter[];
  lowStock: { items: LowStockItem[]; total: number };
  /** True when no closure is entered for the next 60 days. */
  closuresMissing: boolean;
  failedEmails: number;
  toggles: QuickToggles;
  /** Owner and manager only (Plan §11.3); null for staff. */
  revenue: { today: RevenueTotal; week: RevenueTotal } | null;
};
