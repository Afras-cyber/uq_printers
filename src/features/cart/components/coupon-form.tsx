"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck, Info, Tag, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import type { CouponStatus, TotalsPreview } from "../pricing";
import { couponFormSchema, type CouponFormInput, type CouponFormValues } from "../schemas";

type CouponFormProps = {
  /** Code saved in the cart, or null. */
  coupon: string | null;
  /** Latest server preview; its `coupon.status` says whether the code counts. */
  preview: TotalsPreview | undefined;
  isChecking: boolean;
  onApply: (code: string) => void;
  onRemove: () => void;
};

const tone: Record<CouponStatus, "success" | "info" | "danger"> = {
  applied: "success",
  better_offer_applied: "info",
  invalid: "danger",
  used_up: "danger",
  limit_reached: "danger",
  not_eligible: "danger",
};

/** Coupon field + its server verdict. The final check happens again in `place_order`. */
export function CouponForm({ coupon, preview, isChecking, onApply, onRemove }: CouponFormProps) {
  const t = useTranslations("cart.coupon");
  const tv = useTranslations("validation");
  const form = useForm<CouponFormInput, unknown, CouponFormValues>({
    resolver: zodResolver(couponFormSchema),
    defaultValues: { code: "" },
  });
  const error = form.formState.errors.code?.message;

  if (coupon) {
    const verdict = preview?.coupon?.code === coupon ? preview.coupon.status : null;
    const couponOffer = verdict === "applied" && preview?.offer?.viaCoupon ? preview.offer : null;
    const message =
      verdict === null
        ? t("checking")
        : couponOffer
          ? t("appliedOffer", { code: coupon, title: couponOffer.title })
          : t(verdict, { code: coupon });
    const kind = verdict === null || isChecking ? "info" : tone[verdict];
    const Icon = kind === "success" ? CircleCheck : kind === "danger" ? CircleAlert : Info;

    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-2xl px-4 py-2 text-body",
          kind === "success" && "bg-success-soft text-success",
          kind === "danger" && "bg-danger-soft text-danger",
          kind === "info" && "bg-surface-alt text-text-primary",
        )}
      >
        <Icon aria-hidden="true" className="size-5 shrink-0" />
        <p role="status" className="flex-1 font-medium" data-coupon-status={verdict ?? "checking"}>
          {message}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("remove", { code: coupon })}
          onClick={() => {
            onRemove();
            form.reset();
          }}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ code }) => onApply(code))}
      className="flex flex-col gap-2"
    >
      <div className="flex gap-3">
        <label htmlFor="coupon-code" className="sr-only">
          {t("label")}
        </label>
        <div className="flex-1">
          <Input
            id="coupon-code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={t("placeholder")}
            icon={<Tag />}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "coupon-code-error" : undefined}
            {...form.register("code")}
          />
        </div>
        <Button type="submit" variant="secondary">
          {t("apply")}
        </Button>
      </div>
      {error && (
        <p
          id="coupon-code-error"
          className="flex items-start gap-1.5 text-body font-medium text-danger"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{tv(error)}</span>
        </p>
      )}
    </form>
  );
}
