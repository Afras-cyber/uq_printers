import {
  CalendarCheck,
  ChevronRight,
  Clock,
  FileSearch,
  Inbox,
  PackageCheck,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import type { CounterKey, DashboardCounter } from "../types";

const ICON: Record<CounterKey, LucideIcon> = {
  newOrders: Inbox,
  quotesToPrice: ReceiptText,
  paymentsToReview: FileSearch,
  awaitingPayment: Clock,
  readyForPickup: PackageCheck,
  placedToday: CalendarCheck,
};

/** Counters first (Plan §11.6): each one opens the matching list. */
export function CounterGrid({ counters }: { counters: DashboardCounter[] }) {
  const t = useTranslations("admin.dashboard");
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {counters.map(({ key, count, href }) => {
        const Icon = ICON[key];
        const waiting = count > 0 && key !== "placedToday";
        return (
          <li key={key}>
            <Link
              href={href}
              className={cn(
                "group flex h-full min-h-24 flex-col justify-between gap-2 rounded-2xl border p-4 transition-colors",
                waiting
                  ? "border-brand bg-brand-soft hover:bg-surface-alt"
                  : "border-border bg-surface hover:bg-surface-alt",
              )}
            >
              <span className="flex items-center justify-between gap-2 text-body font-medium text-text-primary">
                <span className="flex items-center gap-2">
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-5 shrink-0",
                      waiting ? "text-accent" : "text-text-secondary",
                    )}
                  />
                  {t(`counters.${key}`)}
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-text-secondary transition-transform group-hover:translate-x-0.5"
                />
              </span>
              <span
                className={cn(
                  "text-h1 tabular-nums",
                  waiting ? "text-accent" : "text-text-primary",
                )}
              >
                {count}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
