import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { SectionSwitcher } from "@/components/shared/section-switcher";
import { getService, getServices } from "@/features/catalog/queries";
import { ServicePage } from "@/features/services/components/service-page";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

// Active services prerender at build; one added later renders on its first request.
export async function generateStaticParams() {
  const services = await getServices();
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = await getService((await params).slug);
  if (!service) return {};
  return pageMetadata({
    title: service.name,
    description: service.summary ?? service.name,
    path: `/services/${service.slug}`,
  });
}

export default async function ServiceDetailPage({ params }: Props) {
  const service = await getService((await params).slug);
  if (!service) notFound();
  const t = await getTranslations("services.landing");

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-4 md:py-8">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t("metaTitle"), path: "/services" },
          { name: service.name, path: `/services/${service.slug}` },
        ])}
      />
      <SectionSwitcher className="md:max-w-md" />
      <ServicePage service={service} />
    </main>
  );
}
