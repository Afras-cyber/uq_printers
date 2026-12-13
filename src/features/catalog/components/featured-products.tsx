import { getTranslations } from "next-intl/server";
import { ProductCard } from "@/components/shared/product-card";
import { discountPercent } from "@/features/offers/display";
import { getFeaturedProducts } from "../queries";

/**
 * Home "Shop" products. The add-to-cart action is wired with the cart store in S6.2; until
 * then the whole card links to the product page.
 */
export async function FeaturedProducts() {
  const [products, t, tHome] = await Promise.all([
    getFeaturedProducts(4),
    getTranslations("catalog"),
    getTranslations("home.shop"),
  ]);

  if (products.length === 0) {
    return <p className="text-body text-text-secondary">{tHome("empty")}</p>;
  }

  return (
    <ul aria-label={tHome("featured")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {products.map((product) => {
        const percent = discountPercent(product.priceCents, product.compareAtCents);
        return (
          <li key={product.id} className="flex">
            <ProductCard
              href={`/shop/${product.slug}`}
              name={product.name}
              image={product.image ?? undefined}
              priceCents={product.priceCents}
              compareAtCents={product.compareAtCents ?? undefined}
              discountBadge={percent ? t("discountBadge", { percent }) : undefined}
              stock={product.stock}
              className="w-full"
            />
          </li>
        );
      })}
    </ul>
  );
}
