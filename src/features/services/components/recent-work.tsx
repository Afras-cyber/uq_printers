import { getTranslations } from "next-intl/server";
import { GalleryCard } from "@/components/shared/gallery-card";
import { PageSection } from "@/components/shared/page-section";
import { optionLabel } from "@/features/gallery/labels";
import { getServiceDesigns } from "@/features/gallery/queries";

/** Up to four of this service's designs; hidden when the gallery has none yet. */
export async function RecentWork({ serviceSlug }: { serviceSlug: string }) {
  const [designs, t, tGallery] = await Promise.all([
    getServiceDesigns(serviceSlug, 4),
    getTranslations("services.detail"),
    getTranslations("gallery"),
  ]);
  if (designs.length === 0) return null;
  const label = (slug: string) => optionLabel(tGallery, slug);

  return (
    <PageSection
      id="recent-work"
      title={t("recentWork")}
      link={{
        href: `/gallery?service=${encodeURIComponent(serviceSlug)}`,
        text: t("seeGallery"),
        label: t("seeGalleryLabel"),
      }}
    >
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {designs.map((design) => (
          <li key={design.id} className="flex">
            <GalleryCard
              href={`/gallery/${design.slug}`}
              title={design.title}
              category={label(design.occasions[0] ?? design.serviceSlug)}
              specs={[design.sizes[0], design.papers[0], design.finishes[0]]
                .filter((slug): slug is string => !!slug)
                .map(label)}
              image={design.image ?? undefined}
              trending={design.pinned}
              className="w-full"
            />
          </li>
        ))}
      </ul>
    </PageSection>
  );
}
