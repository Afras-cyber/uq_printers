import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import {
  OrderConfirmation,
  OrderConfirmationSkeleton,
} from "@/features/checkout/components/order-confirmation";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("order.confirmed");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

async function Confirmation({ params }: Props) {
  const { code } = await params;
  return <OrderConfirmation code={decodeURIComponent(code)} />;
}

// Dynamic and private: the order is read only after the signed order cookie checks out.
export default async function OrderConfirmedPage({ params }: Props) {
  const t = await getTranslations("order.confirmed");
  return (
    <main className="w-full px-4 py-6 md:py-10">
      <Suspense fallback={<OrderConfirmationSkeleton label={t("loading")} />}>
        <Confirmation params={params} />
      </Suspense>
    </main>
  );
}
