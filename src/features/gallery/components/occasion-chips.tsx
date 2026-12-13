"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { optionLabel } from "../labels";
import { useGalleryFilters } from "./use-gallery-params";

/** Quick occasion chips under the title: one occasion at a time, "All" clears it. */
export function OccasionChips({ occasions }: { occasions: string[] }) {
  const t = useTranslations("gallery");
  const { params, setParams } = useGalleryFilters();
  const active = params.occasion.length === 1 ? params.occasion[0] : null;

  return (
    <div
      role="group"
      aria-label={t("occasions")}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
    >
      <Chip
        selected={params.occasion.length === 0}
        onClick={() => void setParams({ occasion: null })}
      >
        {t("all")}
      </Chip>
      {occasions.map((occasion) => (
        <Chip
          key={occasion}
          selected={active === occasion}
          onClick={() => void setParams({ occasion: [occasion] })}
        >
          {optionLabel(t, occasion)}
        </Chip>
      ))}
    </div>
  );
}
