import { BookOpen, FileText, GraduationCap, PenLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getCategories } from "../queries";
import type { ProductKind } from "../types";

const icons: Record<ProductKind, LucideIcon> = {
  school_book: GraduationCap,
  story_book: BookOpen,
  past_paper: FileText,
  stationery: PenLine,
};

/** Round quick links to the top-level shop categories. */
export async function CategoryLinks() {
  const [categories, t] = await Promise.all([getCategories(), getTranslations("home.shop")]);
  const topLevel = categories.filter((c) => c.parentId === null);

  return (
    <nav aria-label={t("categories")}>
      <ul className="grid grid-cols-4 gap-2 md:flex md:gap-6">
        {topLevel.map((category) => {
          const Icon = icons[category.kind];
          return (
            <li key={category.id}>
              <Link
                href={`/shop?category=${encodeURIComponent(category.slug)}`}
                className="group flex flex-col items-center gap-2 rounded-xl p-1 text-center text-small text-text-primary"
              >
                <span
                  aria-hidden="true"
                  className="flex size-14 items-center justify-center rounded-full bg-brand-soft text-accent transition-colors group-hover:bg-brand group-hover:text-on-brand [&_svg]:size-6"
                >
                  <Icon />
                </span>
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
