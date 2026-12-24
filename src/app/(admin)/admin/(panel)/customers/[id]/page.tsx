import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireStaff } from "@/features/admin/auth/session";
import { CustomerDetailView } from "@/features/admin/customers/components/customer-detail-view";
import { CustomerDetailSkeleton } from "@/features/admin/customers/components/customers-skeleton";
import { getCustomerDetail } from "@/features/admin/customers/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.customers.detail");
  // No customer name in the tab title: it would end up in browser history.
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

async function Customer({ params }: Props) {
  const [staff, { id }] = await Promise.all([requireStaff(), params]);
  const detail = await getCustomerDetail(id, staff.role);
  if (!detail) notFound();
  return <CustomerDetailView key={detail.customer.id} detail={detail} staff={staff} />;
}

export default async function AdminCustomerPage({ params }: Props) {
  const t = await getTranslations("admin.customers.detail");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <Link href="/admin/customers" className="self-start text-body text-accent underline">
        {t("back")}
      </Link>
      <Suspense fallback={<CustomerDetailSkeleton />}>
        <Customer params={params} />
      </Suspense>
    </main>
  );
}
