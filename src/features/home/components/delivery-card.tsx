import { Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getShopInfo } from "@/features/shop-status/queries";

export async function DeliveryCard() {
  const [info, t] = await Promise.all([getShopInfo(), getTranslations("home.delivery")]);

  return (
    <section
      aria-labelledby="delivery-heading"
      className="flex gap-3 rounded-2xl bg-surface-alt p-4"
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-accent [&_svg]:size-5"
      >
        <Truck />
      </span>
      <div className="flex flex-col gap-1">
        <h2 id="delivery-heading" className="text-body-lg font-semibold text-text-primary">
          {t("title")}
        </h2>
        <p className="text-small text-text-secondary">
          {t("body")}
          {info.courierFeeHint && <> {t("courierHint", { hint: info.courierFeeHint })}</>}
        </p>
      </div>
    </section>
  );
}
