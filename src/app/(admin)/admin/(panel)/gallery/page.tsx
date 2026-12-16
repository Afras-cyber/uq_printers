import type { Metadata } from "next";
import { requireStaff } from "@/features/admin/auth/session";
import { GalleryList } from "@/features/admin/catalog/components/catalogue-lists";
import { listAdminGallery } from "@/features/admin/catalog/queries";

export const metadata: Metadata = { title: "Gallery", robots: { index: false, follow: false } };

export default async function AdminGalleryPage() {
  const staff = await requireStaff("manager");
  const designs = await listAdminGallery();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 lg:px-6">
      <h1 className="text-h1 text-text-primary">Gallery designs</h1>
      <GalleryList designs={designs} canEdit={staff.role === "owner" || staff.role === "manager"} />
    </main>
  );
}
