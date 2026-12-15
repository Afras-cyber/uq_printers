import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentView } from "@/features/payments/components/payment-view";
import { TrackForm } from "@/features/tracking/components/track-form";
import { getOrderView } from "@/features/tracking/queries";
import { normalizeOrderCode } from "@/features/tracking/schemas";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payment");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

async function Payment({ params }: Props) {
  const code = normalizeOrderCode(decodeURIComponent((await params).code));
  const [t, tTrack, order] = await Promise.all([
    getTranslations("payment"),
    getTranslations("tracking"),
    getOrderView(code),
  ]);
  return (
    <>
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-4">
        <Link
          href={`/track/${code}`}
          aria-label={t("back")}
          className={buttonVariants({ variant: "secondary", size: "icon" })}
        >
          <ChevronLeft aria-hidden="true" />
        </Link>
        <h1 className="text-center text-h1 text-text-primary">{t("title")}</h1>
        <span aria-hidden="true" className="size-11" />
      </header>
      {order ? (
        <PaymentView order={order} />
      ) : (
        // No cookie for this order on this browser: phone + order ID, then this page again.
        <>
          <Card className="bg-surface-alt p-4 text-body text-text-primary">
            {tTrack("needPhone", { code })}
          </Card>
          <TrackForm initialCode={code} stayOnPage />
        </>
      )}
    </>
  );
}

// Private and per request: bank details and the order show only after the order cookie checks out.
export default async function OrderPaymentPage({ params }: Props) {
  const t = await getTranslations("payment");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 md:py-10">
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-6">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        }
      >
        <Payment params={params} />
      </Suspense>
    </main>
  );
}
