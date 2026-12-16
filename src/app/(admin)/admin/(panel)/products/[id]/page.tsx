import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/auth/session";
import { CatalogImageUploader } from "@/features/admin/catalog/components/catalog-image-uploader";
import { ProductEditor } from "@/features/admin/catalog/components/product-editor";
import { getAdminProduct, listAdminCategories } from "@/features/admin/catalog/queries";

export const metadata: Metadata = { title: "Edit product", robots: { index: false, follow: false } };

export default async function AdminProductPage({ params }: { params: Promise<{ id: string }> }) {
  const [staff, { id }] = await Promise.all([requireStaff("staff"), params]);
  const isNew = id === "new";
  const [product, categories] = await Promise.all([
    isNew ? Promise.resolve(null) : getAdminProduct(id),
    listAdminCategories(),
  ]);
  if (!isNew && !product) notFound();
  const canEdit = staff.role === "owner" || staff.role === "manager";
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{isNew ? "New product" : "Edit product"}</h1>
      <ProductEditor product={product} categories={categories} canEdit={canEdit} />
      {product && (
        <section className="flex flex-col gap-3">
          <h2 className="text-h2">Images</h2>
          <CatalogImageUploader ownerId={product.id} kind="product" images={product.product_images ?? []} />
        </section>
      )}
    </main>
  );
}
