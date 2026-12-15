"use client";

import { Banknote, Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import { OptionCard } from "./option-card";

type PaymentOptionsProps = {
  /** COD only for pickup or a local area with `cod_allowed` (Plan §8.4). */
  codAllowed: boolean;
  field: UseFormRegisterReturn<"paymentMethod">;
  describedBy?: string;
};

export function PaymentOptions({ codAllowed, field, describedBy }: PaymentOptionsProps) {
  const t = useTranslations("checkout.payment");
  return (
    <div className="flex flex-col gap-3">
      <OptionCard
        id="payment-cod"
        value="cod"
        icon={<Banknote />}
        title={t("cod")}
        description={codAllowed ? t("codBody") : t("codUnavailable")}
        disabled={!codAllowed}
        aria-describedby={describedBy}
        {...field}
      />
      <OptionCard
        id="payment-bank"
        value="bank_transfer"
        icon={<Landmark />}
        title={t("bank")}
        description={t("bankBody")}
        aria-describedby={describedBy}
        {...field}
      />
    </div>
  );
}
