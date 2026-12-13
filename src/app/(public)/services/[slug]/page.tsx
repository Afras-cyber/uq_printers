import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSwitcher } from "@/components/shared/section-switcher";
import { getService, getServices } from "@/features/catalog/queries";
import { ServicePage } from "@/features/services/components/service-page";

type Props = { params: Promise<{ slug: string }> };

// Active services prerender at build; one added later renders on its first request.
export async function generateStaticParams() {
  const services = await getServices();
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = await getService((await params).slug);
  if (!service) return {};
  return { title: service.name, description: service.summary ?? undefined };
}

export default async function ServiceDetailPage({ params }: Props) {
  const service = await getService((await params).slug);
  if (!service) notFound();

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-4 md:py-8">
      <SectionSwitcher className="md:max-w-md" />
      <ServicePage service={service} />
    </main>
  );
}
