import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CartBar } from "@/features/cart/components/cart-bar";
import { getCategories, getPastPaperFacets } from "@/features/catalog/queries";
import { ShopFilters } from "@/features/catalog/components/shop-filters";
import {
  ShopFiltersSkeleton,
  ShopResults,
  ShopResultsSkeleton,
} from "@/features/catalog/components/shop-results";
import { loadShopParams, toShopQuery } from "@/features/catalog/shop-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shop");
  return { title: t("metaTitle"), description: t("metaDescription") };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Filters() {
  const [categories, facets] = await Promise.all([getCategories(), getPastPaperFacets()]);
  const topLevel = categories
    .filter((c) => c.parentId === null)
    .map(({ slug, name }) => ({ slug, name }));
  return <ShopFilters categories={topLevel} facets={facets} />;
}

async function Results({ searchParams }: Props) {
  const params = loadShopParams(await searchParams);
  return <ShopResults query={toShopQuery(params)} page={params.page} />;
}

// The listing depends on URL filters, so it streams; filters render on the client (nuqs).
export default async function ShopPage({ searchParams }: Props) {
  const t = await getTranslations("shop");

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-4 md:py-8">
      <h1 className="text-h1 text-text-primary">{t("title")}</h1>
      <Suspense fallback={<ShopFiltersSkeleton />}>
        <Filters />
      </Suspense>
      <Suspense fallback={<ShopResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
      <CartBar />
    </main>
  );
}
