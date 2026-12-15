"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { reviewPayment } from "../actions";
import { ConfirmDialog, ReasonDialog } from "./order-dialogs";
import { useOrderAction } from "./use-order-action";

/** Confirm or reject a bank slip (any staff, Plan §11.3); a rejection needs a reason. */
export function PaymentReview({
  paymentId,
  code,
  amount,
}: {
  paymentId: string;
  code: string;
  /** Formatted amount the customer should have paid. */
  amount: string;
}) {
  const t = useTranslations("admin.orders.payment");
  const { pending, error, fieldErrors, run, reset } = useOrderAction();
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const openDialog = (kind: "approve" | "reject") => {
    reset();
    setDialog(kind);
  };

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button size="sm" onClick={() => openDialog("approve")}>
        <CircleCheck aria-hidden="true" />
        {t("approve")}
      </Button>
      <Button size="sm" variant="secondary" onClick={() => openDialog("reject")}>
        <CircleX aria-hidden="true" />
        {t("reject")}
      </Button>
      <ConfirmDialog
        key={`approve-${dialog === "approve"}`}
        open={dialog === "approve"}
        onOpenChange={(open) => setDialog(open ? "approve" : null)}
        title={t("approveTitle", { code })}
        description={t("approveDescription", { amount })}
        confirmLabel={t("approve")}
        pending={pending}
        error={error}
        onConfirm={() =>
          run(
            () => reviewPayment({ paymentId, approve: true }),
            t("approved"),
            () => setDialog(null),
          )
        }
      />
      <ReasonDialog
        key={`reject-${dialog === "reject"}`}
        open={dialog === "reject"}
        onOpenChange={(open) => setDialog(open ? "reject" : null)}
        title={t("rejectTitle", { code })}
        description={t("rejectDescription")}
        confirmLabel={t("reject")}
        field="reason"
        pending={pending}
        error={error}
        fieldErrors={fieldErrors}
        onSubmit={(reason) =>
          run(
            () => reviewPayment({ paymentId, approve: false, reason }),
            t("rejected"),
            () => setDialog(null),
          )
        }
      />
    </div>
  );
}
