import { getTranslations } from "next-intl/server";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { getSalesReport, type ServiceRow } from "../queries";
import type { ReportRange } from "../range";
import { Chart } from "./chart";
import { BarList, ReportNav, ReportSection, StatTiles, TableView } from "./report-parts";

export const money = (cents: number) => formatLKR(cents, { cents: "auto" });
/** Noon, so the calendar day is the same in every time zone nearby. */
export const day = (key: string, pattern: string) =>
  formatInShopTime(`${key}T12:00:00+05:30`, pattern);

export async function serviceRows(services: ServiceRow[]) {
  const t = await getTranslations("admin.reports");
  return services.map((row) => ({
    key: row.key,
    name:
      row.key === "shop"
        ? t("services.shop")
        : row.key === "mobile-reload"
          ? t("services.reload")
          : (row.name ?? row.key),
    detail: t("orderCount", { count: row.orders }),
    value: row.revenue_cents,
    text: money(row.revenue_cents),
  }));
}

/** /admin/reports: revenue and orders over time, by service, top products and designs. */
export async function SalesReportView({ range }: { range: ReportRange }) {
  const [t, report] = await Promise.all([getTranslations("admin.reports"), getSalesReport(range)]);
  const { bucket, series, orders } = report;
  const label = bucket === "month" ? "MMM yy" : "d MMM";
  const title = (start: string) =>
    bucket === "week"
      ? t("weekOf", { date: day(start, "d MMM yyyy") })
      : day(start, bucket === "month" ? "MMMM yyyy" : "EEE d MMM yyyy");
  const empty = orders === 0;
  const charts = [
    {
      key: "revenue",
      unit: t("unitRupees"),
      value: (r: (typeof series)[number]) => ({
        value: r.revenue_cents / 100,
        text: money(r.revenue_cents),
      }),
    },
    {
      key: "orders",
      unit: undefined,
      value: (r: (typeof series)[number]) => ({ value: r.orders, text: String(r.orders) }),
    },
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <ReportNav tab="sales" range={range} />
      <StatTiles
        stats={[
          { label: t("revenue"), value: money(report.revenue_cents) },
          { label: t("orders"), value: String(orders) },
          {
            label: t("average"),
            value: money(empty ? 0 : Math.round(report.revenue_cents / orders)),
          },
        ]}
      />
      <p className="text-body text-text-secondary">{t("salesNote")}</p>
      <ReportSection title={t(`overTime.${bucket}`)} report="sales" range={range} empty={empty}>
        <div className="grid gap-6 lg:grid-cols-2">
          {charts.map((chart) => (
            <div key={chart.key} className="flex min-w-0 flex-col gap-1">
              <h3 className="text-body font-medium text-text-primary">{t(chart.key)}</h3>
              <Chart
                name={t(chart.key)}
                unit={chart.unit}
                series={[t(chart.key)]}
                points={series.map((r) => ({
                  label: day(r.start, label),
                  title: title(r.start),
                  values: [chart.value(r)],
                }))}
              />
            </div>
          ))}
        </div>
        <TableView
          caption={t(`overTime.${bucket}`)}
          header={[t("period"), t("orders"), t("revenue")]}
          rows={series.map((r) => [title(r.start), String(r.orders), money(r.revenue_cents)])}
        />
      </ReportSection>
      <ReportSection title={t("byService")} report="sales-services" range={range} empty={empty}>
        <BarList rows={await serviceRows(report.services)} />
      </ReportSection>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportSection
          title={t("topProducts")}
          hint={t("topProductsHint")}
          report="products"
          range={range}
          empty={report.products.length === 0}
        >
          <BarList
            ranked
            rows={report.products.map((r) => ({
              key: r.id ?? r.name,
              name: r.name,
              href: r.id ? `/admin/products/${r.id}` : undefined,
              detail: t("sold", { count: r.qty }),
              value: r.revenue_cents,
              text: money(r.revenue_cents),
            }))}
          />
        </ReportSection>
        <ReportSection
          title={t("topDesigns")}
          hint={t("topDesignsHint")}
          report="designs"
          range={range}
          empty={report.designs.length === 0}
        >
          <BarList
            ranked
            rows={report.designs.map((r) => ({
              key: r.id,
              name: r.name,
              href: `/admin/gallery/${r.id}`,
              detail: money(r.revenue_cents),
              value: r.orders,
              text: t("orderCount", { count: r.orders }),
            }))}
          />
        </ReportSection>
      </div>
    </div>
  );
}
