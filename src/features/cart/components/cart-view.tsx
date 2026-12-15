"use client";

import { CircleAlert, CircleCheck, ShoppingCart, Truck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { isPurchasable } from "../pricing";
import { useCart, useCartHydrated } from "../store";
import { useCartLines } from "../use-cart-lines";
import { useTotalsPreview } from "../use-totals-preview";
import { CartLineRow } from "./cart-line-row";
import { CouponForm } from "./coupon-form";
import { OrderSummary } from "./order-summary";

/**
 * /cart: lines with fresh catalogue prices, coupon, and server-computed totals
 * (`previewTotals`). Nothing here is trusted at checkout; `place_order` recomputes.
 */
export function CartView() {
  const t = useTranslations("cart");
  const tRoot = useTranslations();
  const hydrated = useCartHydrated();
  const items = useCart((s) => s.items);
  const coupon = useCart((s) => s.coupon);
  const { setQty, remove, setCoupon } = useCart.getState();
  const { lines, isLoading: linesLoading } = useCartLines();
  const preview = useTotalsPreview(
    items.length > 0 ? { items, ...(coupon && { couponCode: coupon }) } : null,
  );

  if (!hydrated || (items.length > 0 && linesLoading))
    return <CartSkeleton label={t("page.loading")} />;
  if (items.length === 0) return <EmptyCart />;

  const result = preview.data;
  const totals = result?.ok ? result.data : undefined;
  const pricedById = new Map(totals?.lines.map((l) => [l.productId, l]));
  const shownIds = new Set(lines.map((l) => l.product.id));
  const missingIds = items.map((i) => i.productId).filter((id) => !shownIds.has(id));
  const canCheckout =
    !!totals && isPurchasable(totals) && missingIds.length === 0 && !preview.isUpdating;
  const autoOffer = totals?.offer && !totals.offer.viaCoupon ? totals.offer : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <section aria-labelledby="cart-items" className="flex flex-col gap-4">
        <h2 id="cart-items" className="text-h3 text-text-primary">
          {t("page.itemsHeading")}
        </h2>
        {missingIds.length > 0 && (
          <div className="flex flex-col items-start gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-body text-text-primary">
            <p className="flex items-start gap-2">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
              <span>{t("unavailable.body", { count: missingIds.length })}</span>
            </p>
            <Button variant="secondary" size="sm" onClick={() => missingIds.forEach(remove)}>
              {t("unavailable.remove")}
            </Button>
          </div>
        )}
        {lines.length > 0 && (
          <Card className="p-5">
            <ul className="flex flex-col divide-y divide-border">
              {lines.map((line) => (
                <CartLineRow
                  key={line.product.id}
                  line={line}
                  priced={pricedById.get(line.product.id)}
                  onQtyChange={(qty) => setQty(line.product.id, qty)}
                  onRemove={() => remove(line.product.id)}
                />
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section
        aria-label={t("summary.heading")}
        className="flex flex-col gap-4 lg:sticky lg:top-24"
      >
        <CouponForm
          coupon={coupon}
          preview={totals}
          isChecking={preview.isUpdating}
          onApply={setCoupon}
          onRemove={() => setCoupon(null)}
        />
        {autoOffer && (
          <p className="flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 text-body font-medium text-success">
            <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
            {t("summary.offerApplied", { title: autoOffer.title })}
          </p>
        )}
        {totals?.freeDelivery && (
          <p className="flex items-center gap-2 rounded-2xl bg-surface-alt px-4 py-3 text-body text-text-primary">
            <Truck aria-hidden="true" className="size-5 shrink-0 text-accent" />
            {totals.freeDelivery.label
              ? t("summary.freeDelivery", { label: totals.freeDelivery.label })
              : t("summary.freeDeliveryPlain")}
          </p>
        )}

        {totals ? (
          <OrderSummary preview={totals} deliveryChosen={false} isUpdating={preview.isUpdating} />
        ) : preview.isError || (result && !result.ok) ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-body text-danger"
          >
            <p className="flex items-start gap-2 font-medium">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              {result && !result.ok ? tRoot(result.message) : t("page.previewFailed")}
            </p>
            <Button variant="secondary" size="sm" onClick={() => void preview.refetch()}>
              {t("page.retry")}
            </Button>
          </div>
        ) : (
          <Skeleton className="h-44 rounded-2xl" />
        )}

        {canCheckout ? (
          <Link href="/checkout" className={buttonVariants({ block: true })}>
            {t("page.checkout")}
          </Link>
        ) : (
          <Button block disabled aria-describedby="checkout-blocked">
            {t("page.checkout")}
          </Button>
        )}
        <p id="checkout-blocked" className="text-center text-small text-text-secondary">
          {totals && !preview.isUpdating && (!isPurchasable(totals) || missingIds.length > 0)
            ? t("page.fixItems")
            : t("page.checkoutNote")}
        </p>
      </section>
    </div>
  );
}

export function EmptyCart() {
  const t = useTranslations("cart.page");
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-surface-alt text-accent">
        <ShoppingCart aria-hidden="true" className="size-8" />
      </span>
      <h2 className="text-h3 text-text-primary">{t("emptyTitle")}</h2>
      <p className="max-w-sm text-body-lg text-text-secondary">{t("emptyBody")}</p>
      <Link href="/shop" className={buttonVariants()}>
        {t("browse")}
      </Link>
    </Card>
  );
}

export function CartSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-12 rounded-lg" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-12 rounded-lg" />
      </div>
    </div>
  );
}
