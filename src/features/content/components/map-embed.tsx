"use client";

import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Google map loaded only on request: no third-party iframe, cookies or weight until the
 * visitor asks for it. The directions link next to it always works.
 */
export function MapEmbed({ query }: { query: string }) {
  const t = useTranslations("content.contact");
  const [shown, setShown] = useState(false);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-alt md:aspect-video">
      {shown ? (
        <iframe
          title={t("mapTitle")}
          src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-3 p-4 text-center">
          <MapPin aria-hidden="true" className="size-8 text-accent" />
          <Button variant="secondary" onClick={() => setShown(true)}>
            {t("showMap")}
          </Button>
        </div>
      )}
    </div>
  );
}
