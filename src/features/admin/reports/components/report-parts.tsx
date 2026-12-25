import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import type { ReportName } from "../actions";
import { RANGES, reportHref, type ReportRange, type TopOrder } from "../range";
import { ReportExport } from "./report-export";

const pill = (active: boolean) =>
  cn(
    "inline-flex min-h-11 items-center rounded-full border px-4 text-button",
    active
      ? "border-transparent bg-brand text-on-brand"
      : "border-border bg-surface text-text-primary hover:bg-surface-alt",
  );

export function PillLinks({
  label,
  links,
}: {
  label: string;
  links: { href: string; text: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {links.map(({ href, text, active }) => (
          <li key={href}>
            <Link
              href={href}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={pill(active)}
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const PATHS = { sales: "/admin/reports", customers: "/admin/reports/customers" } as const;

/** Report tabs, then one range for everything below. */
export function ReportNav({
  tab,
  range,
  by,
}: {
  tab: keyof typeof PATHS;
  range: ReportRange;
  by?: TopOrder;
}) {
  const t = useTranslations("admin.reports");
  return (
    <div className="flex flex-col gap-3">
      <PillLinks
        label={t("navLabel")}
        links={(["sales", "customers"] as const).map((key) => ({
          href: reportHref(PATHS[key], range),
          text: t(`tabs.${key}`),
          active: key === tab,
        }))}
      />
      <PillLinks
        label={t("rangeLabel")}
        links={RANGES.map((key) => ({
          href: reportHref(PATHS[tab], key, by),
          text: t(`ranges.${key}`),
          active: key === range,
        }))}
      />
    </div>
  );
}

export function ReportSection({
  title,
  hint,
  report,
  range,
  by,
  empty,
  children,
}: {
  title: string;
  hint?: string;
  report: ReportName;
  range: ReportRange;
  by?: TopOrder;
  empty: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("admin.reports");
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-h3 text-text-primary">{title}</h2>
          {hint && <p className="text-body text-text-secondary">{hint}</p>}
        </div>
        {!empty && <ReportExport report={report} range={range} by={by} title={title} />}
      </div>
      {empty ? <p className="text-body text-text-secondary">{t("empty")}</p> : children}
    </Card>
  );
}

export function StatTiles({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {stats.map(({ label, value }) => (
        <div
          key={label}
          className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4"
        >
          <dt className="text-body text-text-secondary">{label}</dt>
          <dd className="text-price wrap-break-word text-text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type BarRow = {
  key: string;
  name: string;
  detail: string;
  value: number;
  text: string;
  href?: string;
};

/** Ranked bars, each with its value at the tip, so no table is needed beside them. */
export function BarList({ rows, ranked = false }: { rows: BarRow[]; ranked?: boolean }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  const List = ranked ? "ol" : "ul";
  return (
    <List className="flex flex-col gap-3">
      {rows.map((row, index) => (
        <li key={row.key} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-body">
            <span className="flex min-w-0 items-center gap-1.5 text-text-primary">
              {ranked && <span className="text-text-secondary">{index + 1}.</span>}
              {row.href ? (
                <Link
                  href={row.href}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {row.name}
                </Link>
              ) : (
                row.name
              )}
            </span>
            <span className="shrink-0 text-text-secondary">{row.detail}</span>
          </div>
          <div className="flex items-center gap-2 text-body font-medium text-text-primary">
            {/* 9rem stays free for the value, so every bar keeps its true proportion. */}
            <span
              aria-hidden="true"
              style={{ width: `calc((100% - 9rem) * ${row.value / max})` }}
              className="h-3 min-w-0.5 shrink-0 rounded-r-sm bg-chart-1"
            />
            <span className="tabular-nums">{row.text}</span>
          </div>
        </li>
      ))}
    </List>
  );
}

/** The chart's numbers as a table (WCAG twin of the picture). */
export function TableView({
  caption,
  header,
  rows,
}: {
  caption: string;
  header: string[];
  rows: string[][];
}) {
  const t = useTranslations("admin.reports");
  return (
    <details>
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-body text-accent underline underline-offset-4">
        {t("showTable")}
      </summary>
      <table className="w-full text-body">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-small text-text-secondary">
          <tr>
            {header.map((cell, i) => (
              <th
                key={cell}
                scope="col"
                className={cn("py-2 font-medium", i ? "text-right" : "text-left")}
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-text-primary">
          {rows.map(([first, ...cells]) => (
            <tr key={first} className="border-t border-border">
              <th scope="row" className="py-2 text-left font-normal">
                {first}
              </th>
              {cells.map((cell, i) => (
                <td key={header[i + 1]} className="py-2 pl-3 text-right tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
