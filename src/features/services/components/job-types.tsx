import { Copy, FileText, Layers, Mail, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { humanizeSlug } from "@/features/gallery/labels";

const icons: Record<string, LucideIcon> = {
  poster: FileText,
  flyer: Copy,
  brochure: Layers,
  "business-card": Mail,
  banner: Layers,
  letterhead: FileText,
  "photo-print": Copy,
  notes: FileText,
};

/** Other-printing job types from services.config, as an informational grid. */
export function JobTypes({ types }: { types: string[] }) {
  const t = useTranslations("services.types");
  if (types.length === 0) return null;

  return (
    <ul aria-label={t("label")} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {types.map((type) => {
        const Icon = icons[type] ?? FileText;
        const known = t.has(`${type}.title`);
        return (
          <li
            key={type}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
          >
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-accent [&_svg]:size-6"
            >
              <Icon />
            </span>
            <span className="text-h3 text-text-primary">
              {known ? t(`${type}.title`) : humanizeSlug(type)}
            </span>
            {known && (
              <span className="text-small text-text-secondary">{t(`${type}.subtitle`)}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
