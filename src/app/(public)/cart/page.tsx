import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CartView } from "@/features/cart/components/cart-view";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cart.page");
  return {
    ...pageMetadata({ title: t("metaTitle"), description: t("metaDescription"), path: "/cart" }),
    robots: { index: false, follow: true },
  };
}

// Static shell; the cart lives in the browser and its totals come from `previewTotals`.
export default async function CartPage() {
  const t = await getTranslations("cart.page");
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{t("subtitle")}</p>
      </header>
      <CartView />
    </main>
  );
}
