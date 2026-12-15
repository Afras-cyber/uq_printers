import type { Database } from "@/types/database";

export const shopClosedReasons = [
  "emergency",
  "closure",
  "closed_day",
  "before_hours",
  "after_hours",
] as const;
export type ShopClosedReason = (typeof shopClosedReasons)[number];

/** Live state from get_shop_status() (Plan §8.3). Timestamps are ISO strings (UTC). */
export type ShopStatus =
  | { isOpen: true; reason: "open"; closesAt: string }
  | {
      isOpen: false;
      reason: ShopClosedReason;
      /** Emergency message or closure reason (e.g. "Poya day"), entered by staff. */
      message: string | null;
      /** Null when no opening is found within two weeks (or during an emergency closure). */
      nextOpenAt: string | null;
    };

export type OpeningHours = {
  /** 0 = Sunday … 6 = Saturday, in Asia/Colombo. */
  weekday: number;
  isClosed: boolean;
  /** "HH:mm", null on closed days. */
  opens: string | null;
  closes: string | null;
};

export type Closure = {
  /** Colombo calendar date, "yyyy-MM-dd". */
  date: string;
  reason: string;
  kind: Database["public"]["Enums"]["closure_kind"];
};

export type ShopInfo = {
  name: string;
  phone: string | null;
  whatsappNumber: string | null;
  email: string | null;
  address: string | null;
  courierFeeHint: string | null;
  /** Policy values quoted on the FAQ and legal pages, so the copy matches what the DB enforces. */
  quoteValidDays: number;
  unpaidExpiryDays: number;
  customerRetentionYears: number;
  /** Mobile reload amount limits (whole rupees, checked again by place_reload). */
  reloadMinCents: number;
  reloadMaxCents: number;
  /** All seven weekdays, Sunday first. */
  hours: OpeningHours[];
  /** Closures from today onwards, soonest first. */
  upcomingClosures: Closure[];
};
