import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/features/admin/auth/session";
import { OfferEditor } from "@/features/admin/offers/components/offer-editor";
import { getAdminOffer, getScopeCatalog } from "@/features/admin/offers/queries";

type Props = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, t] = await Promise.all([params, getTranslations("admin.offers.editor")]);
  return {
    title: id === "new" ? t("metaNew") : t("metaEdit"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminOfferPage({ params }: Props) {
  const [staff, { id }, t] = await Promise.all([
    requireStaff("manager"),
    params,
    getTranslations("admin.offers.editor"),
  ]);
  const isNew = id === "new";
  if (!isNew && !UUID.test(id)) notFound();
  const [offer, catalog] = await Promise.all([isNew ? null : getAdminOffer(id), getScopeCatalog()]);
  if (!isNew && !offer) notFound();
  const canEdit = staff.role === "owner" || staff.role === "manager";
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 lg:px-6">
      <Link href="/admin/offers" className="self-start text-body text-accent underline">
        {t("back")}
      </Link>
      <h1 className="text-h1 text-text-primary">{isNew ? t("titleNew") : t("titleEdit")}</h1>
      <OfferEditor
        key={offer?.updated_at ?? "new"}
        offer={offer}
        catalog={catalog}
        canEdit={canEdit}
      />
    </main>
  );
}
