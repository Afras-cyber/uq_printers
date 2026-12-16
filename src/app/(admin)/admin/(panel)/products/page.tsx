import type { Metadata } from "next";
import { requireStaff } from "@/features/admin/auth/session";
import { ProductList } from "@/features/admin/catalog/components/catalogue-lists";
import { listAdminProducts } from "@/features/admin/catalog/queries";

export const metadata: Metadata = { title: "Products", robots: { index: false, follow: false } };

export default async function AdminProductsPage() {
  const staff = await requireStaff("staff");
  const products = await listAdminProducts();
  const canEdit = staff.role === "owner" || staff.role === "manager";
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">Products</h1>
      <ProductList products={products} canEdit={canEdit} />
    </main>
  );
}
