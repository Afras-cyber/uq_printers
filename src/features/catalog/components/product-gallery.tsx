"use client";

import { BookOpen } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { CatalogImage } from "../types";

/** Main image with thumbnails when there are several; a placeholder icon when there are none. */
export function ProductGallery({
  images,
  badge,
  placeholder = <BookOpen aria-hidden="true" className="size-16" />,
}: {
  images: CatalogImage[];
  badge?: ReactNode;
  /** Shown when there are no images (book for products, envelope for designs). */
  placeholder?: ReactNode;
}) {
  const t = useTranslations("product");
  const [active, setActive] = useState(0);
  const current = images[active];

  return (
    <div className="flex flex-col gap-3">
      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-3xl bg-surface-alt text-text-secondary md:aspect-[4/3]">
        {current ? (
          <Image
            src={current.src}
            alt={current.alt}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          placeholder
        )}
        {badge && <div className="absolute top-4 left-4">{badge}</div>}
      </div>
      {images.length > 1 && (
        <ul aria-label={t("images")} className="flex gap-2 overflow-x-auto">
          {images.map((image, index) => (
            <li key={image.src}>
              <button
                type="button"
                aria-label={t("showImage", { n: index + 1, total: images.length })}
                aria-current={index === active ? "true" : undefined}
                onClick={() => setActive(index)}
                className={cn(
                  "relative size-16 overflow-hidden rounded-xl border-2",
                  index === active ? "border-brand" : "border-transparent",
                )}
              >
                <Image src={image.src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
