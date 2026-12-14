import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderTracker } from "@/features/tracking/components/order-tracker";
import { TrackForm } from "@/features/tracking/components/track-form";
import { TrackHeader } from "@/features/tracking/components/track-header";
import { getOrderView } from "@/features/tracking/queries";
import { normalizeOrderCode } from "@/features/tracking/schemas";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("tracking");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

async function Tracker({ params }: Props) {
  const code = normalizeOrderCode(decodeURIComponent((await params).code));
  const [t, order] = await Promise.all([getTranslations("tracking"), getOrderView(code)]);
  if (!order) {
    // No cookie for this order on this browser (or no such order): ask for the phone again.
    return (
      <>
        <TrackHeader subtitle={t("subtitle")} />
        <Card className="bg-surface-alt p-4 text-body text-text-primary">
          {t("needPhone", { code })}
        </Card>
        <TrackForm initialCode={code} />
      </>
    );
  }
  return (
    <>
      <TrackHeader subtitle={t("codeSubtitle", { code: order.code })} />
      <OrderTracker initial={order} />
    </>
  );
}

// Private and per request: the order is read only after the signed order cookie checks out.
export default async function TrackOrderPage({ params }: Props) {
  const t = await getTranslations("tracking");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 md:py-10">
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-6">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton className="h-16 w-64" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        }
      >
        <Tracker params={params} />
      </Suspense>
    </main>
  );
}
