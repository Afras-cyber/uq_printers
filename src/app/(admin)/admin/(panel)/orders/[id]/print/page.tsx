import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { OrderPrintView } from "@/features/admin/orders/components/order-print-view";
import { OrderDetailSkeleton } from "@/features/admin/orders/components/orders-skeletons";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("metaTitle") };
}

async function Print({ params }: Props) {
  const [, { id }] = await Promise.all([requireStaff(), params]);
  return <OrderPrintView id={id} />;
}

export default function AdminOrderPrintPage({ params }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 print:max-w-none print:p-0">
      <Suspense fallback={<OrderDetailSkeleton />}>
        <Print params={params} />
      </Suspense>
    </main>
  );
}
