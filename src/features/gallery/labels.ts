// "gold-foil" → "Gold foil" for option slugs that have no message yet.
export function humanizeSlug(slug: string) {
  const words = slug.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type GalleryT = { has: (key: string) => boolean; (key: string): string };

/** Label for a design/quote option slug (size, paper, finish, occasion) from `gallery.options`. */
export function optionLabel(t: GalleryT, slug: string) {
  return t.has(`options.${slug}`) ? t(`options.${slug}`) : humanizeSlug(slug);
}
