"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "../store";

type AddToCartButtonProps = {
  productId: string;
  name: string;
  /** Stock (or the line limit); the server checks stock again at checkout. */
  maxQty: number;
  qty?: number;
  /** Button text; defaults to "Add to cart". */
  children?: ReactNode;
  className?: string;
};

export function AddToCartButton({
  productId,
  name,
  maxQty,
  qty = 1,
  children,
  className,
}: AddToCartButtonProps) {
  const t = useTranslations("cart");
  const add = useCart((state) => state.add);

  const onClick = () => {
    const limited = add(productId, qty, maxQty);
    if (limited) toast.warning(t("limited", { count: maxQty, name }));
    else toast.success(t("added", { name }));
  };

  return (
    <Button size="sm" block onClick={onClick} disabled={maxQty <= 0} className={className}>
      {!children && <Plus aria-hidden="true" />}
      {children ?? t("add")}
      {/* Visible text first, then the product, so the name still contains the label (2.5.3). */}
      <span className="sr-only">: {name}</span>
    </Button>
  );
}
