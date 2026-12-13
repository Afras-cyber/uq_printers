import { Award, Copy, FileText, Layers, Mail, Smartphone, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ServiceTile } from "@/components/shared/service-tile";
import { formatLKR } from "@/lib/money";
import { getServices } from "../queries";

type Tile = { key: string; service: string; icon: LucideIcon; showPrice?: boolean };

// Figma splits two services into two tiles each; every tile opens its service page.
const tiles: Tile[] = [
  { key: "invitations", service: "invitations", icon: Mail, showPrice: true },
  { key: "certificates", service: "certificates", icon: Award },
  { key: "photocopy", service: "photocopy-laminating", icon: Copy },
  { key: "laminating", service: "photocopy-laminating", icon: Layers },
  { key: "reload", service: "mobile-reload", icon: Smartphone },
  { key: "posters", service: "other-printing", icon: FileText },
];

/** Home "Printing services" grid. Tiles for services staff have switched off are hidden. */
export async function ServiceTiles() {
  const [services, t] = await Promise.all([getServices(), getTranslations("home.services")]);
  const bySlug = new Map(services.map((s) => [s.slug, s]));

  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {tiles.map(({ key, service: slug, icon: Icon, showPrice }) => {
        const service = bySlug.get(slug);
        if (!service) return null;
        const unit = service.priceUnit ?? "card";
        const subtitle =
          showPrice && service.fromCents !== null
            ? t("fromPrice", {
                price: formatLKR(service.fromCents, { cents: "auto" }),
                unit: t.has(`units.${unit}`) ? t(`units.${unit}`) : unit,
              })
            : t(`tiles.${key}.subtitle`);
        return (
          <li key={key} className="flex">
            <ServiceTile
              href={`/services/${slug}`}
              icon={<Icon />}
              title={t(`tiles.${key}.title`)}
              subtitle={subtitle}
              className="w-full"
            />
          </li>
        );
      })}
    </ul>
  );
}
