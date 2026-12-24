import { CustomersListSkeleton } from "@/features/admin/customers/components/customers-skeleton";

export default function CustomersLoading() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <CustomersListSkeleton />
    </main>
  );
}
