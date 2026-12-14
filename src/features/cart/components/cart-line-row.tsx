"use client";

import { BookOpen, CircleAlert, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatLKR } from "@/lib/money";
import type { TotalsPreview } from "../pricing";
import type { CartLine } from "../use-cart-lines";
import { QtyStepper } from "./qty-stepper";

type CartLineRowProps = {
  line: CartLine;
  /** The server's view of this line (stock check); undefined until the first preview. */
  priced: TotalsPreview["lines"][number] | undefined;
  onQtyChange: (qty: number) => void;
  onRemove: () => void;
};

export function CartLineRow({ line, priced, onQtyChange, onRemove }: CartLineRowProps) {
  const t = useTranslations("cart");
  const tc = useTranslations("catalog");
  const { product, qty } = line;
  const showCompareAt =
    product.compareAtCents !== null && product.compareAtCents > product.priceCents;
  const stockProblem =
    priced && !priced.inStock
      ? priced.stockQty === null || priced.stockQty <= 0
        ? t("stock.out")
        : t("stock.short", { count: priced.stockQty })
      : null;

  return (
    <li data-cart-line={product.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex gap-4">
        <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-alt text-text-secondary">
          {product.image ? (
            <Image src={product.image.src} alt="" fill sizes="64px" className="object-cover" />
          ) : (
            <BookOpen aria-hidden="true" className="size-7" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-body-lg font-medium text-text-primary">
            <Link href={`/shop/${product.slug}`} className="hover:underline">
              {product.name}
            </Link>
          </h3>
          <p className="flex flex-wrap items-baseline gap-x-2">
            {showCompareAt && <span className="sr-only">{tc("nowPrice")}</span>}
            <span className="text-body-lg font-semibold">
              {formatLKR(product.priceCents, { cents: "auto" })}
            </span>
            {showCompareAt && product.compareAtCents !== null && (
              <>
                <span className="sr-only">{tc("wasPrice")}</span>
                <s className="text-small text-text-secondary">
                  {formatLKR(product.compareAtCents, { cents: "auto" })}
                </s>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("remove", { name: product.name })}
          onClick={onRemove}
          className="text-text-secondary"
        >
          <Trash2 aria-hidden="true" />
        </Button>
        <QtyStepper
          value={qty}
          max={Math.max(product.maxQty, qty)}
          onChange={onQtyChange}
          label={t("quantityOf", { name: product.name })}
        />
      </div>
      {stockProblem && (
        <p className="flex items-start gap-1.5 text-body font-medium text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{stockProblem}</span>
        </p>
      )}
    </li>
  );
}
