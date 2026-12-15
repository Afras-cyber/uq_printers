import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { cn } from "@/lib/cn";
import { listQuoteQueue } from "../queries";
import { QUOTE_TABS, type QuoteTab } from "../tabs";

// Shown on the card; the full spec is on the order page.
const SUMMARY_KEYS = ["quantity", "size", "paper_size", "needed_by", "event_date", "description"];

/** /admin/quotes: requests to price, quotes sent and quotes accepted (Plan §8.3, §11.2). */
export async function QuotesView({ tab }: { tab: QuoteTab }) {
  const [{ rows, counts }, t, to] = await Promise.all([
    listQuoteQueue(tab),
    getTranslations("admin.quotes"),
    getTranslations("admin.orders"),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={t("tabsLabel")} className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {QUOTE_TABS.map((key) => (
            <li key={key}>
              <Link
                href={key === "new" ? "/admin/quotes" : `/admin/quotes?tab=${key}`}
                aria-current={key === tab ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-body-lg whitespace-nowrap",
                  key === tab
                    ? "border-accent bg-brand-soft text-accent"
                    : "border-border bg-surface text-text-primary hover:bg-surface-alt",
                )}
              >
                {t(`tabs.${key}`)}
                <span className="tabular-nums">{counts[key]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-center">
          <FileQuestion aria-hidden="true" className="size-8 text-text-secondary" />
          <h2 className="text-h3 text-text-primary">{t(`empty.${tab}`)}</h2>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const summary = row.spec.filter(([key]) => SUMMARY_KEYS.includes(key));
            return (
              <li key={row.id}>
                <Link
                  href={`/admin/orders/${row.id}${tab === "accepted" ? "" : "#quote-builder"}`}
                  data-quote-code={row.code}
                  className="flex h-full flex-col gap-2 rounded-2xl border border-border bg-surface p-4 hover:bg-surface-alt"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-h3 text-text-primary">{row.code}</span>
                    <span className="text-small text-text-secondary">
                      {formatInShopTime(row.placedAt, "d MMM, h:mm a")}
                    </span>
                  </span>
                  <span className="text-body-lg font-medium text-text-primary">{row.service}</span>
                  <span className="text-body text-text-secondary">
                    {row.name}
                    {row.fulfilment && <> · {to(`fulfilment.${row.fulfilment}`)}</>}
                  </span>
                  {summary.length > 0 && (
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-body">
                      {summary.map(([key, value]) => (
                        <div key={key} className="contents">
                          <dt className="text-text-secondary">
                            {to.has(`quote.specKey.${key}`) ? to(`quote.specKey.${key}`) : key}
                          </dt>
                          <dd className="line-clamp-2 break-words text-text-primary">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {tab !== "new" && (
                    <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-2">
                      <span className="text-body text-text-secondary">
                        {row.validUntil &&
                          to("quote.validUntil", {
                            date: formatInShopTime(row.validUntil, "d MMM yyyy"),
                          })}
                      </span>
                      <span className="text-body-lg font-semibold tabular-nums">
                        {formatLKR(row.totalCents)}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
