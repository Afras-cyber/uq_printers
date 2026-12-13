import { ChevronDown } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { faqJsonLd } from "@/lib/seo";
import { getPolicyValues } from "../policy-values";

type Group = { title: string; items: { q: string; a: string }[] };

/** FAQ as native <details> disclosures (keyboard and screen-reader friendly) + FAQPage JSON-LD. */
export async function FaqList() {
  const [t, format] = await Promise.all([getTranslations("content"), getFormatter()]);
  const values = await getPolicyValues(format, t);
  const groups = (t.raw("faq.groups") as Group[]).map((group, i) => ({
    title: t(`faq.groups.${i}.title`),
    items: group.items.map((_, j) => ({
      question: t(`faq.groups.${i}.items.${j}.q`, values),
      answer: t(`faq.groups.${i}.items.${j}.a`, values),
    })),
  }));

  return (
    <>
      <JsonLd data={faqJsonLd(groups.flatMap((g) => g.items))} />
      {groups.map((group) => (
        <section key={group.title} className="flex flex-col gap-3">
          <h2 className="text-h3 text-text-primary">{group.title}</h2>
          <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
            {group.items.map((item) => (
              <details key={item.question} className="group px-4">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-body-lg font-medium text-text-primary [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-5 shrink-0 text-text-secondary transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="pb-4 text-body-lg text-text-secondary">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
