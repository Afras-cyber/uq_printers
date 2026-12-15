import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { OrderDetailView } from "@/features/admin/orders/components/order-detail-view";
import { OrderDetailSkeleton } from "@/features/admin/orders/components/orders-skeletons";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("metaTitle") };
}

async function Detail({ params }: Props) {
  const [staff, { id }] = await Promise.all([requireStaff(), params]);
  return <OrderDetailView id={id} staff={staff} />;
}

export default function AdminOrderPage({ params }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 lg:px-6">
      <Suspense fallback={<OrderDetailSkeleton />}>
        <Detail params={params} />
      </Suspense>
    </main>
  );
}
