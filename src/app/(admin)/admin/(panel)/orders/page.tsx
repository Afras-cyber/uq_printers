import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { OrdersListSkeleton } from "@/features/admin/orders/components/orders-skeletons";
import { OrdersView } from "@/features/admin/orders/components/orders-view";
import { parseOrderFilters } from "@/features/admin/orders/filters";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("metaTitle") };
}

async function Orders({ searchParams }: Props) {
  const [staff, params] = await Promise.all([requireStaff(), searchParams]);
  return <OrdersView filters={parseOrderFilters(params)} staff={staff} />;
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  const t = await getTranslations("admin.orders");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense fallback={<OrdersListSkeleton />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
