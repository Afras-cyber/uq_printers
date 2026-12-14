import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { CheckoutView } from "@/features/checkout/components/checkout-view";
import { ClosedNotice } from "@/features/checkout/components/closed-notice";
import { getDeliveryAreas } from "@/features/checkout/queries";
import { getShopInfo } from "@/features/shop-status/queries";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checkout");
  return {
    ...pageMetadata({
      title: t("metaTitle"),
      description: t("metaDescription"),
      path: "/checkout",
    }),
    robots: { index: false, follow: false },
  };
}

// Static shell with cached delivery areas; the closed notice streams (time-dependent) and the
// form is a client island over the browser cart.
export default async function CheckoutPage() {
  const [t, areas, shop] = await Promise.all([
    getTranslations("checkout"),
    getDeliveryAreas(),
    getShopInfo(),
  ]);
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex items-center gap-4">
        <Link
          href="/cart"
          aria-label={t("back")}
          className={buttonVariants({ variant: "secondary", size: "icon" })}
        >
          <ChevronLeft aria-hidden="true" />
        </Link>
        <div className="flex flex-col">
          <h1 className="text-h1 text-text-primary">{t("title")}</h1>
          <p className="text-body-lg text-text-secondary">{t("subtitle")}</p>
        </div>
      </header>
      <CheckoutView
        areas={areas}
        courierHint={shop.courierFeeHint}
        closedNotice={
          <Suspense fallback={null}>
            <ClosedNotice />
          </Suspense>
        }
      />
    </main>
  );
}
