import type { Metadata } from "next";
import { requireStaff } from "@/features/admin/auth/session";
import { CategoryManager } from "@/features/admin/catalog/components/category-manager";
import { listAdminCategories } from "@/features/admin/catalog/queries";

export const metadata: Metadata = { title: "Categories", robots: { index: false, follow: false } };

export default async function AdminCategoriesPage() {
  const staff = await requireStaff("manager");
  const categories = await listAdminCategories();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">Categories</h1>
      <CategoryManager categories={categories} canEdit={staff.role === "owner" || staff.role === "manager"} />
    </main>
  );
}
