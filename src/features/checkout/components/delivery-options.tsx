"use client";

import { Package, Store, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import { formatLKR } from "@/lib/money";
import { PICKUP } from "../schemas";
import type { DeliveryArea } from "../types";
import { OptionCard } from "./option-card";

type DeliveryOptionsProps = {
  areas: DeliveryArea[];
  courierHint: string | null;
  field: UseFormRegisterReturn<"delivery">;
  describedBy?: string;
};

/** Delivery areas from the database (admin-managed) plus pickup at the shop. */
export function DeliveryOptions({ areas, courierHint, field, describedBy }: DeliveryOptionsProps) {
  const t = useTranslations("checkout.delivery");

  const describe = (area: DeliveryArea) => {
    if (!area.localDelivery)
      return courierHint ? t("courierHint", { hint: courierHint }) : t("courier");
    const fee =
      area.feeCents > 0
        ? t("fee", { fee: formatLKR(area.feeCents, { cents: "auto" }) })
        : t("freeFee");
    return `${area.codAllowed ? t("local") : t("localBankOnly")} · ${fee}`;
  };

  return (
    <div className="flex flex-col gap-3">
      {areas.map((area) => (
        <OptionCard
          key={area.id}
          id={`delivery-${area.id}`}
          value={area.id}
          icon={area.localDelivery ? <Truck /> : <Package />}
          title={area.name}
          description={describe(area)}
          aria-describedby={describedBy}
          {...field}
        />
      ))}
      <OptionCard
        id="delivery-pickup"
        value={PICKUP}
        icon={<Store />}
        title={t("pickup")}
        description={t("pickupBody")}
        aria-describedby={describedBy}
        {...field}
      />
    </div>
  );
}
