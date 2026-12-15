"use client";

import type { ReactNode } from "react";
import { facetKeys, type GalleryQuery } from "../gallery-params";
import type { GalleryFacets, GalleryPage } from "../types";
import { GalleryResults } from "./gallery-results";
import { GalleryToolbar } from "./gallery-toolbar";
import { OccasionChips } from "./occasion-chips";
import { useGalleryFilters } from "./use-gallery-params";

type GalleryBrowserProps = {
  query: GalleryQuery;
  initial: GalleryPage;
  facets: GalleryFacets;
  /** Server-rendered Trending strip, shown only while no filter is applied. */
  trending: ReactNode;
};

export function GalleryBrowser({ query, initial, facets, trending }: GalleryBrowserProps) {
  const { setParams } = useGalleryFilters();
  const filtered = query.service !== "" || facetKeys.some((key) => query[key].length > 0);
  const clearAll = () =>
    void setParams({
      service: null,
      ...Object.fromEntries(facetKeys.map((key) => [key, null])),
    });

  return (
    <div className="flex flex-col gap-6">
      <OccasionChips occasions={facets.occasion} />
      {!filtered && trending}
      <GalleryToolbar query={query} total={initial.total ?? 0} facets={facets} />
      <GalleryResults initial={initial} query={query} onClear={clearAll} />
    </div>
  );
}
