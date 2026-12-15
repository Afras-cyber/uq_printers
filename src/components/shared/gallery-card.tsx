import { Flame, Mail } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { cardFocusClass, stretchedLinkClass } from "./card-link";

type GalleryCardProps = {
  href: string;
  title: string;
  /** Overline, e.g. "Wedding". */
  category: string;
  /** e.g. ["A5", "Art card", "Gold foil"]. */
  specs: string[];
  image?: { src: string; alt: string };
  trending?: boolean;
  /** "row": compact list item (gallery list view) with the image on the left. */
  layout?: "card" | "row";
  className?: string;
};

export function GalleryCard({
  href,
  title,
  category,
  specs,
  image,
  trending = false,
  layout = "card",
  className,
}: GalleryCardProps) {
  const t = useTranslations("gallery");
  const row = layout === "row";

  return (
    <article
      className={cn(
        cardFocusClass,
        "flex overflow-hidden rounded-2xl border border-border bg-surface",
        row ? "flex-row items-stretch" : "flex-col",
        className,
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-center bg-surface-alt text-text-secondary",
          row ? "w-28 shrink-0" : "aspect-[4/5]",
        )}
      >
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={row ? "112px" : "(min-width: 768px) 25vw, 50vw"}
            className="object-cover"
          />
        ) : (
          <Mail aria-hidden="true" className="size-9" />
        )}
        {trending && !row && (
          <Badge variant="solid" icon={<Flame />} className="absolute top-2 left-2">
            {t("trending")}
          </Badge>
        )}
      </div>
      <div className={cn("flex flex-col gap-1 p-3", row && "min-h-28 justify-center")}>
        {trending && row && (
          <Badge variant="solid" icon={<Flame />}>
            {t("trending")}
          </Badge>
        )}
        <p className="text-overline uppercase text-brand">{category}</p>
        <h3 className="text-body-lg font-medium">
          <Link href={href} className={stretchedLinkClass}>
            {title}
          </Link>
        </h3>
        <p className="text-small text-text-secondary">{specs.join(" · ")}</p>
      </div>
    </article>
  );
}
