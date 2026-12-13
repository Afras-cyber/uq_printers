import { ChevronLeft, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { PageSection } from "@/components/shared/page-section";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { CartBar } from "@/features/cart/components/cart-bar";
import { ProductPurchase } from "@/features/cart/components/product-purchase";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { ProductSpecs } from "@/features/catalog/components/product-specs";
import { ShareButton } from "@/features/catalog/components/share-button";
import { productJsonLd } from "@/features/catalog/json-ld";
import { ShopProductCard } from "@/features/catalog/components/shop-results";
import { StockBadge } from "@/features/catalog/components/stock-badge";
import {
  getCategories,
  getProduct,
  getProductIndex,
  getRelatedProducts,
} from "@/features/catalog/queries";
import { DeliveryCard } from "@/features/home/components/delivery-card";
import { discountPercent } from "@/features/offers/display";
import { InfoBanner } from "@/features/services/components/info-banner";
import { formatLKR } from "@/lib/money";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

// Published products prerender at build; new ones render on their first request.
export async function generateStaticParams() {
  return (await getProductIndex()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getProduct((await params).slug);
  if (!result || !("product" in result)) return {};
  const { product } = result;
  const base = pageMetadata({
    title: product.name,
    description: product.description ?? product.name,
    path: `/shop/${product.slug}`,
  });
  return product.image
    ? { ...base, openGraph: { ...base.openGraph, images: [{ url: product.image.src }] } }
    : base;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result) notFound();
  if ("redirectTo" in result) permanentRedirect(`/shop/${result.redirectTo}`);
  const { product } = result;

  const [related, categories, t, tCatalog, tShop] = await Promise.all([
    getRelatedProducts(product),
    getCategories(),
    getTranslations("product"),
    getTranslations("catalog"),
    getTranslations("shop"),
  ]);
  // "Browse all" opens the product's top-level shop category.
  const own = categories.find((c) => c.id === product.category.id);
  const topLevel = categories.find((c) => c.id === own?.parentId) ?? own;
  const percent = discountPercent(product.priceCents, product.compareAtCents);
  const showCompareAt = product.compareAtCents !== null && percent !== null;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-4 md:py-8">
      <JsonLd data={productJsonLd(product)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: tShop("title"), path: "/shop" },
          ...(topLevel ? [{ name: topLevel.name, path: `/shop?category=${topLevel.slug}` }] : []),
          { name: product.name, path: `/shop/${product.slug}` },
        ])}
      />
      <div className="flex items-center justify-between">
        <Link
          href="/shop"
          aria-label={t("back")}
          className={buttonVariants({ variant: "secondary", size: "icon" })}
        >
          <ChevronLeft aria-hidden="true" />
        </Link>
        <ShareButton title={product.name} />
      </div>

      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <ProductGallery
          images={product.images}
          badge={
            percent ? <Badge variant="solid">{tCatalog("discountBadge", { percent })}</Badge> : null
          }
        />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-overline uppercase text-brand">{product.category.name}</p>
            <h1 className="text-h1 text-text-primary">{product.name}</h1>
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex items-baseline gap-2">
                {showCompareAt && <span className="sr-only">{tCatalog("nowPrice")}</span>}
                <span className="text-h2 text-text-primary">
                  {formatLKR(product.priceCents, { cents: "auto" })}
                </span>
                {showCompareAt && product.compareAtCents !== null && (
                  <s className="text-body-lg text-text-secondary">
                    <span className="sr-only">{tCatalog("wasPrice")} </span>
                    {formatLKR(product.compareAtCents, { cents: "auto" })}
                  </s>
                )}
              </p>
              <StockBadge stock={product.stock} />
            </div>
          </div>

          {product.kind === "past_paper" && (
            <InfoBanner icon={<Info />}>{t("printedOnly")}</InfoBanner>
          )}

          <ProductSpecs product={product} />

          <ProductPurchase
            productId={product.id}
            name={product.name}
            priceCents={product.priceCents}
            maxQty={product.maxQty}
          />
          <DeliveryCard />
        </div>
      </div>

      {related.length > 0 && (
        <PageSection
          id="related"
          title={t("related")}
          link={
            topLevel
              ? {
                  href: `/shop?category=${encodeURIComponent(topLevel.slug)}`,
                  text: t("browseAll"),
                  label: t("browseAllLabel", { category: topLevel.name }),
                }
              : undefined
          }
        >
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {related.map((item) => (
              <li key={item.id} className="flex">
                <ShopProductCard product={item} />
              </li>
            ))}
          </ul>
        </PageSection>
      )}
      <CartBar />
    </main>
  );
}
