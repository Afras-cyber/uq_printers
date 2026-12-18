export const ALL_TAB = "all";
export const UNCATEGORISED_TAB = "uncategorised";

export type ProductTab = { key: string; label: string; count: number };

type HasCategory = { category: { slug: string; name: string } | null };

/** One tab per category that has products, "All" first, "Uncategorised" last when needed. */
export function buildProductTabs(products: HasCategory[]): ProductTab[] {
  const byCategory = new Map<string, ProductTab>();
  let uncategorised = 0;
  for (const product of products) {
    if (!product.category) {
      uncategorised += 1;
      continue;
    }
    const existing = byCategory.get(product.category.slug);
    if (existing) existing.count += 1;
    else
      byCategory.set(product.category.slug, {
        key: product.category.slug,
        label: product.category.name,
        count: 1,
      });
  }
  const categories = [...byCategory.values()].sort((a, b) => a.label.localeCompare(b.label));
  return [
    { key: ALL_TAB, label: "All", count: products.length },
    ...categories,
    ...(uncategorised
      ? [{ key: UNCATEGORISED_TAB, label: "Uncategorised", count: uncategorised }]
      : []),
  ];
}

/** Falls back to "All" for an unknown or empty key (e.g. a stale `?category=` link). */
export function resolveTab(tabs: ProductTab[], key: string | null | undefined) {
  return tabs.some((tab) => tab.key === key) ? (key as string) : ALL_TAB;
}

export function productsInTab<T extends HasCategory>(products: T[], key: string): T[] {
  if (key === ALL_TAB) return products;
  if (key === UNCATEGORISED_TAB) return products.filter((product) => !product.category);
  return products.filter((product) => product.category?.slug === key);
}
