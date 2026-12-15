import { getFormatter, getTranslations } from "next-intl/server";
import { getPolicyValues } from "../policy-values";

export type ContentPageKey = "about" | "privacy" | "terms" | "refunds" | "delivery";
type Section = { heading: string; paragraphs?: string[]; items?: string[] };

const legal = new Set<ContentPageKey>(["privacy", "terms", "refunds"]);

/** Text page built from `content.<page>.sections` in messages (about, policies, delivery). */
export async function ContentPage({ page }: { page: ContentPageKey }) {
  const [t, format] = await Promise.all([getTranslations("content"), getFormatter()]);
  const values = await getPolicyValues(format, t);
  const sections = t.raw(`${page}.sections`) as Section[];
  const isLegal = legal.has(page);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{t(`${page}.title`)}</h1>
        {isLegal && <p className="text-small text-text-secondary">{t("updated")}</p>}
      </header>
      {isLegal && (
        <p className="rounded-2xl bg-warning-soft px-4 py-3 text-body text-warning">
          {t("draftNote")}
        </p>
      )}
      {sections.map((section, i) => (
        <section key={section.heading} className="flex flex-col gap-2">
          <h2 className="text-h3 text-text-primary">{t(`${page}.sections.${i}.heading`)}</h2>
          {section.paragraphs?.map((_, j) => (
            <p key={j} className="text-body-lg text-text-secondary">
              {t(`${page}.sections.${i}.paragraphs.${j}`, values)}
            </p>
          ))}
          {section.items && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-body-lg text-text-secondary">
              {section.items.map((_, j) => (
                <li key={j}>{t(`${page}.sections.${i}.items.${j}`, values)}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </main>
  );
}
