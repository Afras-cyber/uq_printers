import Link from "next/link";
import { useTranslations } from "next-intl";

export default function HomePage() {
  const t = useTranslations();

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center gap-6 px-4 py-10">
      <section className="rounded-2xl border border-border bg-surface p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-brand">
          {t("common.tagline")}
        </p>
        <h1 className="mt-2 text-[28px] font-bold leading-[34px] text-text-primary">
          {t("foundation.title")}
        </h1>
        <p className="mt-2 text-[16px] leading-[24px] text-text-secondary">
          {t("foundation.subtitle")}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="inline-flex min-h-11 items-center rounded-full bg-success-soft px-4 py-2 text-[14px] font-medium text-success">
            {t("foundation.statusCheck")}
          </span>
          <Link
            href="/api/health"
            className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 py-2.5 text-[15px] font-semibold text-on-brand transition-opacity hover:opacity-90"
          >
            {t("foundation.healthLink")}
          </Link>
        </div>
      </section>
    </main>
  );
}
