"use client";

import { ArrowRight, Ban, Truck, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { setOrderStatus } from "../actions";
import type { OrderStatus } from "../filters";
import type { OrderAction } from "../next-actions";
import { DispatchDialog, ErrorText, ReasonDialog } from "./order-dialogs";
import { useOrderAction } from "./use-order-action";

type DialogKind = "cancel" | "decline" | "dispatch" | null;

/** Button text for an action ("Start packing", "Dispatch", "Cancel order"). */
export function useActionLabel() {
  const t = useTranslations("admin.orders.actions");
  const ts = useTranslations("tracking.status");
  return (action: OrderAction) => {
    if (action.type !== "advance") return t(action.type);
    const key = `advance.${action.to}` as const;
    return t.has(key) ? t(key) : t("advance.other", { status: ts(action.to) });
  };
}

type Props = {
  orderId: string;
  code: string;
  actions: OrderAction[];
  primary: OrderAction | null;
  /** Shown when there is no button here (e.g. "Review the payment slip below"). */
  hint?: string;
};

/**
 * Status buttons limited to the valid transitions for this order and role (Plan §11.2), with
 * a reason for cancel/decline and courier details for dispatch (Plan §11.6). On phones the
 * main next step also sits in a sticky bar above the tab bar (Plan §11.1).
 */
export function OrderActions({ orderId, code, actions, primary, hint }: Props) {
  const t = useTranslations("admin.orders");
  const ts = useTranslations("tracking.status");
  const label = useActionLabel();
  const { pending, error, fieldErrors, run, reset } = useOrderAction();
  const [dialog, setDialog] = useState<DialogKind>(null);

  const move = (to: OrderStatus, extra: Record<string, string> = {}) =>
    run(
      () => setOrderStatus({ orderId, to, ...extra }),
      t("actions.moved", { code, status: ts(to) }),
      () => setDialog(null),
    );

  function start(action: OrderAction) {
    reset();
    if (action.type === "advance") move(action.to);
    else setDialog(action.type);
  }

  const open = (kind: DialogKind) => (value: boolean) => {
    if (!value) setDialog(null);
    else setDialog(kind);
  };

  const others = actions.filter((a) => a !== primary);
  const icon = (action: OrderAction) =>
    action.type === "dispatch" ? (
      <Truck aria-hidden="true" />
    ) : action.type === "cancel" ? (
      <Ban aria-hidden="true" />
    ) : action.type === "decline" ? (
      <XCircle aria-hidden="true" />
    ) : (
      <ArrowRight aria-hidden="true" />
    );

  return (
    <section aria-labelledby="order-actions-heading" className="flex flex-col gap-3">
      <h2 id="order-actions-heading" className="text-h3 text-text-primary">
        {t("actions.heading")}
      </h2>
      {actions.length === 0 && (
        <p className="text-body text-text-secondary">{hint ?? t("actions.noneOpen")}</p>
      )}
      {actions.length > 0 && hint && <p className="text-body text-text-secondary">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {primary && (
          <Button disabled={pending} onClick={() => start(primary)} data-primary-action>
            {icon(primary)}
            {label(primary)}
          </Button>
        )}
        {others.map((action) => (
          <Button
            key={action.type === "advance" ? action.to : action.type}
            variant={action.type === "cancel" || action.type === "decline" ? "ghost" : "secondary"}
            disabled={pending}
            onClick={() => start(action)}
          >
            {icon(action)}
            {label(action)}
          </Button>
        ))}
      </div>
      {error && dialog === null && <ErrorText>{error}</ErrorText>}

      {primary && (
        // Phones: the next step stays in reach above the tab bar while scrolling (the page
        // leaves room for it with bottom padding).
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-surface px-4 py-3 md:hidden print:hidden">
          <Button block disabled={pending} onClick={() => start(primary)}>
            {icon(primary)}
            {pending ? t("actions.working") : label(primary)}
          </Button>
        </div>
      )}

      <ReasonDialog
        key={`cancel-${dialog === "cancel"}`}
        open={dialog === "cancel"}
        onOpenChange={open("cancel")}
        title={t("dialogs.cancel.title", { code })}
        description={t("dialogs.cancel.description")}
        confirmLabel={t("dialogs.cancel.confirm")}
        pending={pending}
        error={error}
        fieldErrors={fieldErrors}
        onSubmit={(note) => move("cancelled", { note })}
      />
      <ReasonDialog
        key={`decline-${dialog === "decline"}`}
        open={dialog === "decline"}
        onOpenChange={open("decline")}
        title={t("dialogs.decline.title", { code })}
        description={t("dialogs.decline.description")}
        confirmLabel={t("dialogs.decline.confirm")}
        pending={pending}
        error={error}
        fieldErrors={fieldErrors}
        onSubmit={(note) => move("declined", { note })}
      />
      <DispatchDialog
        key={`dispatch-${dialog === "dispatch"}`}
        open={dialog === "dispatch"}
        onOpenChange={open("dispatch")}
        title={t("dialogs.dispatch.title", { code })}
        description={t("dialogs.dispatch.description")}
        confirmLabel={t("dialogs.dispatch.confirm")}
        pending={pending}
        error={error}
        fieldErrors={fieldErrors}
        onSubmit={(courierName, trackingNumber) =>
          move("dispatched", { courierName, trackingNumber })
        }
      />
    </section>
  );
}
