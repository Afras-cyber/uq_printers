import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { Staff } from "@/features/admin/auth/session";
import { cn } from "@/lib/cn";
import { isClosed, orderActions, primaryAction, toActionable } from "../next-actions";
import { getOrderDetail } from "../queries";
import { OrderActions } from "./order-actions";
import { OrderMessages, OrderNotes, OrderTimeline } from "./order-activity";
import { OrderCustomer } from "./order-customer";
import { OrderFiles } from "./order-files";
import { OrderHeader } from "./order-header";
import { OrderPayment } from "./order-payment";
import { OrderSummary } from "./order-summary";

/**
 * /admin/orders/[id] (Plan §11.1, §11.2): phones get one column of collapsible sections with
 * the next step pinned above the tab bar; desktops get timeline, items and files on the left
 * and actions, payment and customer on the right.
 */
export async function OrderDetailView({ id, staff }: { id: string; staff: Staff }) {
  const [detail, t] = await Promise.all([getOrderDetail(id), getTranslations("admin.orders")]);
  if (!detail) notFound();

  const { order } = detail;
  const actionable = toActionable(order);
  const actions = orderActions(actionable, detail.rules, staff.role);
  const primary = primaryAction(actionable, actions);
  const hint = isClosed(order.status)
    ? t("actions.closed")
    : order.status === "payment_review"
      ? t("actions.slipHint")
      : order.kind === "quote" && (order.status === "received" || order.status === "quote_ready")
        ? t("actions.quoteHint")
        : undefined;

  return (
    <div className={cn("flex flex-col gap-6", primary && "pb-20 md:pb-0")}>
      <OrderHeader detail={detail} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
        <div className="flex flex-col gap-4 lg:order-2">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <OrderActions
              orderId={order.id}
              code={order.code}
              actions={actions}
              primary={primary}
              hint={hint}
            />
          </div>
          <OrderPayment detail={detail} />
          <OrderCustomer detail={detail} />
        </div>
        <div className="flex flex-col gap-4 lg:order-1">
          <OrderSummary detail={detail} actionable={actionable} role={staff.role} />
          <OrderFiles detail={detail} />
          <OrderMessages detail={detail} />
          <OrderNotes detail={detail} />
          <OrderTimeline detail={detail} />
        </div>
      </div>
    </div>
  );
}
