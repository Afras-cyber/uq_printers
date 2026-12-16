import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/auth/session";
import { CatalogImageUploader } from "@/features/admin/catalog/components/catalog-image-uploader";
import { GalleryDesignEditor } from "@/features/admin/catalog/components/gallery-design-editor";
import { getAdminGalleryDesign, listAdminServices } from "@/features/admin/catalog/queries";

export const metadata: Metadata = { title: "Edit design", robots: { index: false, follow: false } };

export default async function AdminGalleryDesignPage({ params }: { params: Promise<{ id: string }> }) {
  const [staff, { id }] = await Promise.all([requireStaff("manager"), params]);
  const isNew = id === "new";
  const [design, services] = await Promise.all([
    isNew ? Promise.resolve(null) : getAdminGalleryDesign(id),
    listAdminServices(),
  ]);
  if (!isNew && !design) notFound();
  const canEdit = staff.role === "owner" || staff.role === "manager";
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">{isNew ? "New design" : "Edit design"}</h1>
      <GalleryDesignEditor design={design} services={services} canEdit={canEdit} />
      {design && (
        <section className="flex flex-col gap-3">
          <h2 className="text-h2">Images</h2>
          <CatalogImageUploader ownerId={design.id} kind="gallery" images={design.design_images ?? []} />
        </section>
      )}
    </main>
  );
}
