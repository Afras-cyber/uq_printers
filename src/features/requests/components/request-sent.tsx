"use client";

import { Check, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyCodeButton } from "@/features/checkout/components/copy-code-button";

type RequestSentProps = {
  code: string;
  kind: "quote" | "reload";
  /** Reload: the amount to transfer, already formatted. */
  amount?: string;
  /** Quote files: some could not be attached. */
  missingFiles?: boolean;
};

/** Replaces the form once the request is in: order ID, what happens next, tracking. */
export function RequestSent({ code, kind, amount, missingFiles }: RequestSentProps) {
  const t = useTranslations("requests.sent");
  const tOrder = useTranslations("order.confirmed");

  return (
    <Card
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-4 p-5 text-center"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-success-soft">
        <span className="flex size-10 items-center justify-center rounded-full bg-success text-on-brand">
          <Check aria-hidden="true" className="size-6" strokeWidth={3} />
        </span>
      </span>
      <h3 className="text-h2 text-text-primary">{t(`${kind}Title`)}</h3>
      <div className="flex w-full flex-col items-center gap-1 rounded-2xl bg-brand-soft px-4 py-4">
        <span className="text-small font-semibold tracking-wide text-accent uppercase">
          {tOrder("idLabel")}
        </span>
        <span className="flex items-center gap-3">
          <span data-order-code="" className="text-h1 font-bold text-text-primary">
            {code}
          </span>
          <CopyCodeButton code={code} label={tOrder("copy")} copied={tOrder("copied")} />
        </span>
      </div>
      <p className="text-body-lg text-text-secondary">
        {kind === "reload" ? t("reloadBody", { amount: amount ?? "" }) : t("quoteBody")}
      </p>
      {missingFiles && (
        <p className="flex items-start gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-left text-body text-text-primary">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
          {t("missingFiles")}
        </p>
      )}
      <div className="flex w-full flex-col gap-3">
        {kind === "reload" && (
          <Link href={`/order/${code}/payment`} className={buttonVariants({ block: true })}>
            {tOrder("uploadSlip")}
          </Link>
        )}
        <Link
          href="/track"
          className={buttonVariants({
            variant: kind === "reload" ? "secondary" : "primary",
            block: true,
          })}
        >
          {tOrder("track")}
        </Link>
      </div>
      <p className="text-small text-text-secondary">{t("keepId")}</p>
    </Card>
  );
}
