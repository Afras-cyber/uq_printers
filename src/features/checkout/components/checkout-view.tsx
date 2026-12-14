"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { TurnstileWidget } from "@/components/shared/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CartLineRow } from "@/features/cart/components/cart-line-row";
import { CartSkeleton, EmptyCart } from "@/features/cart/components/cart-view";
import { CouponForm } from "@/features/cart/components/coupon-form";
import { OrderSummary } from "@/features/cart/components/order-summary";
import { isPurchasable } from "@/features/cart/pricing";
import { useCart, useCartHydrated } from "@/features/cart/store";
import { useCartLines } from "@/features/cart/use-cart-lines";
import { useTotalsPreview } from "@/features/cart/use-totals-preview";
import { placeShopOrder } from "../actions";
import {
  checkoutFormSchema,
  PICKUP,
  type CheckoutFormInput,
  type CheckoutFormValues,
} from "../schemas";
import type { DeliveryArea } from "../types";
import { DeliveryOptions } from "./delivery-options";
import { PaymentOptions } from "./payment-options";

type CheckoutViewProps = {
  areas: DeliveryArea[];
  courierHint: string | null;
  /** Streamed server notice, shown only while the shop is closed. */
  closedNotice: ReactNode;
};

const FORM_ID = "checkout-form";
// Coupon verdicts place_order accepts; anything else is dropped before submitting.
const USABLE_COUPON = new Set(["applied", "better_offer_applied"]);
const FIELD_ORDER = [
  "name",
  "phone",
  "email",
  "address",
  "town",
  "delivery",
  "paymentMethod",
  "notes",
] as const;

/** /checkout (Checkout – Light.png): items, coupon, details, delivery, payment, live totals. */
export function CheckoutView({ areas, courierHint, closedNotice }: CheckoutViewProps) {
  const t = useTranslations("checkout");
  const tc = useTranslations("cart");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();

  const hydrated = useCartHydrated();
  const items = useCart((s) => s.items);
  const coupon = useCart((s) => s.coupon);
  const { setQty, remove, setCoupon, clear } = useCart.getState();
  const { lines, isLoading: linesLoading } = useCartLines();

  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [token, setToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [honeypot, setHoneypot] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placedCode, setPlacedCode] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const form = useForm<CheckoutFormInput, unknown, CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      address: "",
      town: "",
      notes: "",
      marketingOptIn: false,
    },
    // Focus follows the visual order (FIELD_ORDER), not RHF's registration order.
    shouldFocusError: false,
  });
  const { errors } = form.formState;
  const [delivery, paymentMethod, phone] = useWatch({
    control: form.control,
    name: ["delivery", "paymentMethod", "phone"],
  });

  const area = areas.find((a) => a.id === delivery);
  const fulfilment =
    delivery === PICKUP
      ? "pickup"
      : area
        ? area.localDelivery
          ? "local_delivery"
          : "courier"
        : undefined;
  const codAllowed = delivery === PICKUP || !!area?.codAllowed;

  const preview = useTotalsPreview(
    items.length > 0 && !placedCode
      ? {
          items,
          ...(coupon && { couponCode: coupon }),
          ...(fulfilment && { fulfilment }),
          ...(area && { deliveryAreaId: area.id }),
          // COD that the new delivery choice no longer allows is cleared below; skip it here.
          ...(paymentMethod && (paymentMethod !== "cod" || codAllowed) && { paymentMethod }),
          ...(phone && { phone }),
        }
      : null,
  );

  if (placedCode) {
    return (
      <p role="status" className="py-12 text-center text-body-lg text-text-secondary">
        {t("redirecting")}
      </p>
    );
  }
  if (!hydrated || (items.length > 0 && linesLoading))
    return <CartSkeleton label={tc("page.loading")} />;
  if (items.length === 0) return <EmptyCart />;

  const result = preview.data;
  const totals = result?.ok ? result.data : undefined;
  const pricedById = new Map(totals?.lines.map((l) => [l.productId, l]));
  const shownIds = new Set(lines.map((l) => l.product.id));
  const itemsOk =
    !!totals && isPurchasable(totals) && items.every((i) => shownIds.has(i.productId));
  const autoOffer = totals?.offer && !totals.offer.viaCoupon ? totals.offer : null;
  const errorText = (key?: string) => (key ? tv(key) : undefined);

  const deliveryField = form.register("delivery", {
    onChange: (event: { target: { value: string } }) => {
      const next = areas.find((a) => a.id === event.target.value);
      const nextCod = event.target.value === PICKUP || !!next?.codAllowed;
      if (!nextCod && form.getValues("paymentMethod") === "cod") {
        form.resetField("paymentMethod");
      }
    },
  });

  const focusFirstError = (fields: readonly string[]) => {
    const first = FIELD_ORDER.find((f) => fields.includes(f));
    if (first) form.setFocus(first);
  };

  const onSubmit = form.handleSubmit(
    (values) => {
      setSubmitError(null);
      if (!token) {
        setSubmitError(tv("botCheck"));
        return;
      }
      const status = totals?.coupon?.code === coupon ? totals?.coupon?.status : undefined;
      const couponCode = coupon && status && USABLE_COUPON.has(status) ? coupon : undefined;

      startTransition(async () => {
        const res = await placeShopOrder({
          ...values,
          items,
          couponCode,
          idempotencyKey,
          turnstileToken: token,
          company: honeypot,
        });
        if (res.ok) {
          setPlacedCode(res.data.code);
          router.replace(`/order/${res.data.code}/confirmed`);
          clear();
          return;
        }
        // The token was spent (or rejected): get a new one for the next try.
        setTurnstileReset((n) => n + 1);
        if (res.code === "validation" && res.fieldErrors) {
          const fields = FIELD_ORDER.filter((f) => res.fieldErrors?.[f]);
          for (const f of fields) form.setError(f, { message: res.fieldErrors[f][0] });
          focusFirstError(fields);
        }
        if (res.code === "out_of_stock") {
          void queryClient.invalidateQueries({ queryKey: ["cart-lines"] });
          void preview.refetch();
          setSubmitError(t("outOfStock"));
        } else if (res.code === "invalid_coupon") {
          setCoupon(null);
          setSubmitError(t("couponRemoved"));
        } else {
          setSubmitError(tRoot(res.message));
        }
      });
    },
    (errors) => focusFirstError(Object.keys(errors)),
  );

  const sectionHeading = "text-h3 text-text-primary";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
      <div className="flex flex-col gap-6">
        <section aria-labelledby="checkout-items" className="flex flex-col gap-4">
          <h2 id="checkout-items" className={sectionHeading}>
            {t("itemsHeading")}
          </h2>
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
              {tc("summary.offerApplied", { title: autoOffer.title })}
            </p>
          )}
        </section>

        <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
          <section aria-labelledby="checkout-details" className="flex flex-col gap-4">
            <h2 id="checkout-details" className={sectionHeading}>
              {t("detailsHeading")}
            </h2>
            <Card className="flex flex-col gap-5 p-5">
              <Field id="name" label={t("name.label")} error={errorText(errors.name?.message)}>
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="name"
                    placeholder={t("name.placeholder")}
                    {...form.register("name")}
                  />
                )}
              </Field>
              <Field
                id="phone"
                label={t("phone.label")}
                hint={t("phone.hint")}
                error={errorText(errors.phone?.message)}
              >
                {(control) => (
                  <Input
                    {...control}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder={t("phone.placeholder")}
                    {...form.register("phone")}
                  />
                )}
              </Field>
              <Field
                id="email"
                label={t("email.label")}
                hint={t("email.hint")}
                error={errorText(errors.email?.message)}
              >
                {(control) => (
                  <Input
                    {...control}
                    type="email"
                    autoComplete="email"
                    placeholder={t("email.placeholder")}
                    {...form.register("email")}
                  />
                )}
              </Field>
              {delivery !== PICKUP && (
                <>
                  <Field
                    id="address"
                    label={t("address.label")}
                    error={errorText(errors.address?.message)}
                  >
                    {(control) => (
                      <Input
                        {...control}
                        autoComplete="street-address"
                        placeholder={t("address.placeholder")}
                        {...form.register("address")}
                      />
                    )}
                  </Field>
                  <Field id="town" label={t("town.label")} error={errorText(errors.town?.message)}>
                    {(control) => (
                      <Input
                        {...control}
                        autoComplete="address-level2"
                        placeholder={t("town.placeholder")}
                        {...form.register("town")}
                      />
                    )}
                  </Field>
                </>
              )}
              <Field id="notes" label={t("notes.label")} error={errorText(errors.notes?.message)}>
                {(control) => (
                  <Input
                    {...control}
                    placeholder={t("notes.placeholder")}
                    {...form.register("notes")}
                  />
                )}
              </Field>
              <label className="flex min-h-11 items-start gap-3 text-body text-text-primary">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-brand"
                  {...form.register("marketingOptIn")}
                />
                <span>{t("marketing")}</span>
              </label>
              {/* Honeypot: people never see or fill it. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label>
                  Company
                  <input
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </label>
              </div>
            </Card>
          </section>

          <fieldset className="flex flex-col gap-4">
            <legend className={`${sectionHeading} mb-4`}>{t("delivery.heading")}</legend>
            <DeliveryOptions
              areas={areas}
              courierHint={courierHint}
              field={deliveryField}
              describedBy={errors.delivery ? "delivery-error" : undefined}
            />
            {errors.delivery?.message && (
              <FieldError id="delivery-error">{tv(errors.delivery.message)}</FieldError>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className={`${sectionHeading} mb-4`}>{t("payment.heading")}</legend>
            <PaymentOptions
              codAllowed={codAllowed}
              field={form.register("paymentMethod")}
              describedBy={errors.paymentMethod ? "payment-error" : undefined}
            />
            {errors.paymentMethod?.message && (
              <FieldError id="payment-error">{tv(errors.paymentMethod.message)}</FieldError>
            )}
          </fieldset>
        </form>
      </div>

      <section
        aria-label={tc("summary.heading")}
        className="flex flex-col gap-4 lg:sticky lg:top-24"
      >
        {closedNotice}
        {totals ? (
          <OrderSummary
            preview={totals}
            deliveryChosen={!!fulfilment}
            isUpdating={preview.isUpdating}
          />
        ) : result && !result.ok ? (
          <FieldError role="alert">{tRoot(result.message)}</FieldError>
        ) : (
          <Skeleton className="h-44 rounded-2xl" />
        )}
        <TurnstileWidget onToken={setToken} resetKey={turnstileReset} label={t("botCheckLabel")} />
        {submitError && <FieldError role="alert">{submitError}</FieldError>}
        <Button
          type="submit"
          form={FORM_ID}
          block
          disabled={pending || !itemsOk || preview.isUpdating}
          aria-describedby="checkout-footnote"
        >
          {pending ? t("submitting") : t("submit")}
        </Button>
        <p id="checkout-footnote" className="text-center text-small text-text-secondary">
          {totals && !itemsOk ? tc("page.fixItems") : t("footnote")}
        </p>
      </section>
    </div>
  );
}

function FieldError({ id, role, children }: { id?: string; role?: "alert"; children: ReactNode }) {
  return (
    <p id={id} role={role} className="flex items-start gap-1.5 text-body font-medium text-danger">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
