"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatLKR } from "@/lib/money";
import { AddToCartButton } from "./add-to-cart-button";
import { QtyStepper } from "./qty-stepper";

type ProductPurchaseProps = {
  productId: string;
  name: string;
  priceCents: number;
  maxQty: number;
};

/** Product page quantity stepper and "Add to cart · Rs. X" button. */
export function ProductPurchase({ productId, name, priceCents, maxQty }: ProductPurchaseProps) {
  const t = useTranslations("cart");
  const [qty, setQty] = useState(1);

  if (maxQty <= 0) {
    return (
      <button
        type="button"
        disabled
        className="min-h-12 w-full rounded-lg bg-surface-alt px-5 text-button text-text-secondary"
      >
        {t("outOfStock")}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <span aria-hidden="true" className="text-body-lg font-medium text-text-primary">
          {t("quantity")}
        </span>
        <QtyStepper value={qty} max={maxQty} onChange={setQty} label={t("quantity")} />
      </div>
      <AddToCartButton
        productId={productId}
        name={name}
        maxQty={maxQty}
        qty={qty}
        className="min-h-12"
      >
        {t("addWithPrice", { price: formatLKR(priceCents * qty, { cents: "auto" }) })}
      </AddToCartButton>
    </div>
  );
}
