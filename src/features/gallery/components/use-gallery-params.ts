"use client";

import { createSerializer, useQueryStates } from "nuqs";
import { useTransition } from "react";
import { facetKeys, galleryParams, type GalleryQuery } from "../gallery-params";

/** Filter changes re-run the server listing (shallow: false) and keep history clean. */
export function useGalleryFilters() {
  const [pending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(galleryParams, {
    shallow: false,
    scroll: false,
    history: "replace",
    startTransition,
  });
  return { params, setParams, pending };
}

const serializer = createSerializer(galleryParams);

/** "?occasion=wedding&size=a5" for a query (no view, defaults dropped) — /api/gallery uses it. */
export function serializeQuery(query: GalleryQuery): string {
  const values: Record<string, string | string[] | null> = {
    service: query.service || null,
    sort: query.sort === "trending" ? null : query.sort,
  };
  for (const key of facetKeys) values[key] = query[key].length > 0 ? query[key] : null;
  return serializer(values);
}
