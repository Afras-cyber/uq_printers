"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useQueryState } from "nuqs";
import { useTranslations } from "next-intl";
import { GalleryCard } from "@/components/shared/gallery-card";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { galleryParams, type GalleryQuery } from "../gallery-params";
import { optionLabel } from "../labels";
import type { GalleryPage } from "../types";
import { serializeQuery } from "./use-gallery-params";

type GalleryResultsProps = {
  /** First page, rendered on the server (crawlable, no loading flash). */
  initial: GalleryPage;
  query: GalleryQuery;
  onClear: () => void;
};

/** Design grid/list with "Load more designs" (TanStack Query + keyset cursor, Plan §10). */
export function GalleryResults({ initial, query, onClear }: GalleryResultsProps) {
  const t = useTranslations("gallery");
  const [view] = useQueryState("view", galleryParams.view);
  const search = serializeQuery(query);

  const pages = useInfiniteQuery({
    queryKey: ["gallery", search],
    queryFn: async ({ pageParam, signal }): Promise<GalleryPage> => {
      const params = new URLSearchParams(search);
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/gallery?${params}`, { signal });
      if (!res.ok) throw new Error(`gallery page ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    initialData: { pages: [initial], pageParams: [null] },
    getNextPageParam: (last) => last.nextCursor,
  });

  const designs = pages.data.pages.flatMap((page) => page.items);
  const total = initial.total ?? designs.length;
  const label = (slug: string) => optionLabel(t, slug);

  if (designs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-surface px-6 py-10 text-center">
        <span
          aria-hidden="true"
          className="flex size-20 items-center justify-center rounded-full bg-brand-soft text-accent"
        >
          <Search className="size-9" />
        </span>
        <h2 className="text-h2 text-text-primary">{t("empty.title")}</h2>
        <p className="max-w-sm text-body-lg text-text-secondary">{t("empty.body")}</p>
        <div className="flex w-full max-w-sm flex-col gap-3">
          <Button block onClick={onClear}>
            {t("empty.clear")}
          </Button>
          <WhatsAppButton message={t("empty.whatsappMessage")} block>
            {t("empty.whatsapp")}
          </WhatsAppButton>
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby="gallery-results" className="flex flex-col gap-4">
      {/* Cards use h3 titles; this keeps the heading outline h1 → h2 → h3. */}
      <h2 id="gallery-results" className="sr-only">
        {t("results")}
      </h2>
      <ul
        className={cn(
          view === "list"
            ? "flex flex-col gap-3"
            : "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4",
        )}
      >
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
              layout={view === "list" ? "row" : "card"}
              className="w-full"
            />
          </li>
        ))}
      </ul>

      {pages.hasNextPage && (
        <Button
          variant="secondary"
          block
          disabled={pages.isFetchingNextPage}
          onClick={() => void pages.fetchNextPage()}
        >
          {pages.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
        </Button>
      )}
      <p role="status" className="text-center text-body text-text-secondary">
        {pages.isFetchNextPageError
          ? t("loadError")
          : t("showing", { shown: designs.length, total })}
      </p>
    </section>
  );
}
