import { getTranslations } from "next-intl/server";
import { getFeaturedProducts } from "../queries";
import { ShopProductCard } from "./shop-results";

/** Home "Shop" products, with the same card and add-to-cart button as /shop. */
export async function FeaturedProducts() {
  const [products, t] = await Promise.all([getFeaturedProducts(4), getTranslations("home.shop")]);

  if (products.length === 0) {
    return <p className="text-body text-text-secondary">{t("empty")}</p>;
  }

  return (
    <ul aria-label={t("featured")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {products.map((product) => (
        <li key={product.id} className="flex">
          <ShopProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
