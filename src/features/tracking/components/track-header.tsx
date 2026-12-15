import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

/** "‹  Track order / subtitle" header from the Track order frames. */
export async function TrackHeader({ subtitle }: { subtitle: string }) {
  const t = await getTranslations("tracking");
  return (
    <header className="flex items-center gap-4">
      <Link
        href="/"
        aria-label={t("back")}
        className={buttonVariants({ variant: "secondary", size: "icon" })}
      >
        <ChevronLeft aria-hidden="true" />
      </Link>
      <div className="flex flex-col">
        <h1 className="text-h1 text-text-primary">{t("title")}</h1>
        <p className="text-body-lg text-text-secondary">{subtitle}</p>
      </div>
    </header>
  );
}
