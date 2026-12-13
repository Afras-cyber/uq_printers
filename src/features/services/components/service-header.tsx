import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";

export function ServiceHeader({ title, summary }: { title: string; summary: string | null }) {
  const t = useTranslations("services.detail");

  return (
    <div className="flex items-start gap-3">
      <Link
        href="/services"
        aria-label={t("back")}
        className={buttonVariants({ variant: "secondary", size: "icon", className: "mt-0.5" })}
      >
        <ChevronLeft aria-hidden="true" />
      </Link>
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-h1 text-text-primary">{title}</h1>
        {summary && <p className="text-body text-text-secondary">{summary}</p>}
      </div>
    </div>
  );
}
