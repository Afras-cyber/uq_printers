import { SearchX } from "lucide-react";
import Link from "next/link";
import { createSerializer } from "nuqs/server";
import { getTranslations } from "next-intl/server";
import { ProductCard } from "@/components/shared/product-card";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddToCartButton } from "@/features/cart/components/add-to-cart-button";
import { discountPercent } from "@/features/offers/display";
import { getProducts } from "../queries";
import { SHOP_PAGE_SIZE, shopParams, type ShopQuery } from "../shop-params";
import type { ProductSummary } from "../types";
import { ShopSortSelect } from "./shop-sort";

const serialize = createSerializer(shopParams);
const gridClass = "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4";

/** Product card with its add-to-cart island (hidden by the card when out of stock). */
export async function ShopProductCard({ product }: { product: ProductSummary }) {
  const t = await getTranslations("catalog");
  const percent = discountPercent(product.priceCents, product.compareAtCents);
  return (
    <ProductCard
      href={`/shop/${product.slug}`}
      name={product.name}
      image={product.image ?? undefined}
      priceCents={product.priceCents}
      compareAtCents={product.compareAtCents ?? undefined}
      discountBadge={percent ? t("discountBadge", { percent }) : undefined}
      stock={product.stock}
      action={
        <AddToCartButton productId={product.id} name={product.name} maxQty={product.maxQty} />
      }
      className="w-full"
    />
  );
}

export async function ShopResults({ query, page }: { query: ShopQuery; page: number }) {
  const [{ items, total }, t] = await Promise.all([getProducts(query), getTranslations("shop")]);
  const nextHref =
    items.length < total
      ? `/shop${serialize({
          q: query.q || null,
          category: query.category || null,
          grade: query.grade || null,
          subject: query.subject || null,
          medium: query.medium || null,
          year: query.year,
          sort: query.sort === "popular" ? null : query.sort,
          page: page + 1,
        })}`
      : null;

  return (
    <section aria-labelledby="shop-results-heading" className="flex flex-col gap-4">
      {/* Cards use h3 titles; this keeps the heading outline h1 → h2 → h3. */}
      <h2 id="shop-results-heading" className="sr-only">
        {t("results")}
      </h2>
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="text-body text-text-secondary">
          {t("count", { count: total })}
        </p>
        <ShopSortSelect />
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-8 text-center">
          <SearchX aria-hidden="true" className="size-8 text-text-secondary" />
          <h2 className="text-h3 text-text-primary">{t("empty.title")}</h2>
          <p className="text-body text-text-secondary">{t("empty.body")}</p>
          <Link href="/shop" className={buttonVariants({ variant: "secondary" })}>
            {t("empty.clear")}
          </Link>
        </div>
      ) : (
        <ul className={gridClass}>
          {items.map((product) => (
            <li key={product.id} className="flex">
              <ShopProductCard product={product} />
            </li>
          ))}
        </ul>
      )}

      {nextHref && (
        <Link
          href={nextHref}
          scroll={false}
          className={buttonVariants({ variant: "secondary", className: "self-center" })}
        >
          {t("showMore")}
        </Link>
      )}
    </section>
  );
}

export function ShopResultsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-11 w-36" />
      </div>
      <div className={gridClass}>
        {Array.from({ length: SHOP_PAGE_SIZE / 4 }, (_, i) => (
          <Skeleton key={i} className="h-72 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function ShopFiltersSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <Skeleton className="h-12 w-full" />
      <div className="flex gap-2">
        {["w-16", "w-32", "w-28", "w-28"].map((w, i) => (
          <Skeleton key={i} className={`h-11 rounded-full ${w}`} />
        ))}
      </div>
    </div>
  );
}
