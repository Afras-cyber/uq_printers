"use client";

import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatLKR } from "@/lib/money";
import { useCartLines } from "../use-cart-lines";

/**
 * Floating "N items · Rs. X · View cart" bar on shop pages. The subtotal uses prices fetched
 * fresh from the server; checkout recalculates everything.
 */
export function CartBar() {
  const t = useTranslations("cart");
  const { count, subtotalCents, isLoading } = useCartLines();
  if (count === 0) return null;

  return (
    <>
      {/* Spacer so the last row of content is not hidden behind the fixed bar. */}
      <div aria-hidden="true" className="h-20" />
      <div
        data-cart-bar=""
        className="fixed inset-x-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[1168px] md:bottom-6"
      >
        <Link
          href="/cart"
          className="flex min-h-16 items-center justify-between gap-4 rounded-2xl bg-brand px-5 py-3 text-on-brand shadow-elevated transition-colors hover:bg-accent hover:text-on-accent"
        >
          <span className="flex flex-col">
            <span className="text-small">{t("items", { count })}</span>
            <span className="text-price">
              {isLoading ? t("totalPending") : formatLKR(subtotalCents, { cents: "auto" })}
            </span>
          </span>
          <span className="flex items-center gap-2 text-button">
            {t("view")}
            <ShoppingCart aria-hidden="true" className="size-5" />
          </span>
        </Link>
      </div>
    </>
  );
}
