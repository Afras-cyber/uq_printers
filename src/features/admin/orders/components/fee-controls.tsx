"use client";

import { Pencil, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { setCourierFee, setOrderFees } from "../actions";
import { AmountsDialog } from "./order-dialogs";
import { useOrderAction } from "./use-order-action";

const rupees = (cents: number) =>
  cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);

type Props = {
  orderId: string;
  code: string;
  /** Any staff: enter the courier fee that is still "to be confirmed" (Plan §8.4). */
  courierFee: boolean;
  /** Owner and manager: change or waive fees with a reason (Plan §8.4a, §11.3a). */
  changeFees: boolean;
  deliveryFeeCents: number;
  codFeeCents: number;
};

export function FeeControls({
  orderId,
  code,
  courierFee,
  changeFees,
  deliveryFeeCents,
  codFeeCents,
}: Props) {
  const t = useTranslations("admin.orders.fees");
  const { pending, error, fieldErrors, run, reset } = useOrderAction();
  const [dialog, setDialog] = useState<"courier" | "change" | null>(null);
  if (!courierFee && !changeFees) return null;

  const openDialog = (kind: "courier" | "change") => {
    reset();
    setDialog(kind);
  };
  const common = { pending, error, fieldErrors };

  return (
    <div className="flex flex-wrap gap-2 pt-2 print:hidden">
      {courierFee && (
        <Button size="sm" onClick={() => openDialog("courier")}>
          <Truck aria-hidden="true" />
          {t("courier")}
        </Button>
      )}
      {changeFees && (
        <Button size="sm" variant="secondary" onClick={() => openDialog("change")}>
          <Pencil aria-hidden="true" />
          {t("change")}
        </Button>
      )}
      <AmountsDialog
        key={`courier-${dialog === "courier"}`}
        {...common}
        open={dialog === "courier"}
        onOpenChange={(open) => setDialog(open ? "courier" : null)}
        title={t("courierTitle", { code })}
        description={t("courierDescription")}
        confirmLabel={t("save")}
        fields={[{ name: "fee", label: t("courierFee"), initial: "" }]}
        onSubmit={(values) =>
          run(
            () => setCourierFee({ orderId, fee: values.fee }),
            t("saved"),
            () => setDialog(null),
          )
        }
      />
      <AmountsDialog
        key={`change-${dialog === "change"}`}
        {...common}
        open={dialog === "change"}
        onOpenChange={(open) => setDialog(open ? "change" : null)}
        title={t("changeTitle", { code })}
        description={t("changeDescription")}
        confirmLabel={t("save")}
        withReason
        fields={[
          { name: "deliveryFee", label: t("deliveryFee"), initial: rupees(deliveryFeeCents) },
          { name: "codFee", label: t("codFee"), initial: rupees(codFeeCents) },
        ]}
        onSubmit={(values) =>
          run(
            () =>
              setOrderFees({
                orderId,
                deliveryFee: values.deliveryFee,
                codFee: values.codFee,
                reason: values.reason,
              }),
            t("saved"),
            () => setDialog(null),
          )
        }
      />
    </div>
  );
}
