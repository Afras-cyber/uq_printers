import { getTranslations } from "next-intl/server";
import { GalleryCard } from "@/components/shared/gallery-card";
import { optionLabel } from "../labels";
import { getTrendingDesigns } from "../queries";

/** Home Trending strip: horizontal scroll on phones, a row of cards from md up. */
export async function TrendingStrip() {
  const [designs, t, tHome] = await Promise.all([
    getTrendingDesigns(6),
    getTranslations("gallery"),
    getTranslations("home.trending"),
  ]);
  const label = (slug: string) => optionLabel(t, slug);

  if (designs.length === 0) {
    return <p className="text-body text-text-secondary">{tHome("empty")}</p>;
  }

  return (
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-6">
      {designs.map((design) => (
        <li
          key={design.id}
          className="flex w-[45%] max-w-56 shrink-0 snap-start md:w-auto md:max-w-none"
        >
          <GalleryCard
            href={`/gallery/${design.slug}`}
            title={design.title}
            category={label(design.occasions[0] ?? design.serviceSlug)}
            specs={[design.sizes[0], design.papers[0], design.finishes[0]]
              .filter((slug): slug is string => !!slug)
              .map(label)}
            image={design.image ?? undefined}
            trending
            className="w-full"
          />
        </li>
      ))}
    </ul>
  );
}
