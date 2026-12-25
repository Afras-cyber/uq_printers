import { getTranslations } from "next-intl/server";
import { getCustomerReport, getTopCustomers } from "../queries";
import { reportHref, TOP_ORDERS, type ReportRange, type TopOrder } from "../range";
import { Chart } from "./chart";
import { BarList, PillLinks, ReportNav, ReportSection, StatTiles, TableView } from "./report-parts";
import { day, money, serviceRows } from "./sales-report";

/** /admin/reports/customers (§8.12): top 10, new versus returning, spend per service. */
export async function CustomerReportView({ range, by }: { range: ReportRange; by: TopOrder }) {
  const [t, report, top] = await Promise.all([
    getTranslations("admin.reports"),
    getCustomerReport(range),
    getTopCustomers(range, by),
  ]);
  const { customers, months } = report;
  const rate = customers === 0 ? 0 : Math.round((report.repeat_customers / customers) * 100);

  return (
    <div className="flex flex-col gap-4">
      <ReportNav tab="customers" range={range} by={by} />
      <StatTiles
        stats={[
          { label: t("customers"), value: String(customers) },
          { label: t("repeatRate"), value: `${rate}%` },
          { label: t("averageCompleted"), value: money(report.average_cents) },
        ]}
      />
      <p className="text-body text-text-secondary">{t("customersNote")}</p>
      <ReportSection
        title={t("topCustomers")}
        report="top-customers"
        range={range}
        by={by}
        empty={top.length === 0}
      >
        <PillLinks
          label={t("rankBy")}
          links={TOP_ORDERS.map((key) => ({
            href: reportHref("/admin/reports/customers", range, key),
            text: t(`by.${key}`),
            active: key === by,
          }))}
        />
        <BarList
          ranked
          rows={top.map((r) => {
            const count = t("orderCount", { count: r.orders });
            const spend = money(r.spend_cents);
            return {
              key: r.customer_id,
              name: r.name || t("noName"),
              href: `/admin/customers/${r.customer_id}`,
              detail: by === "spend" ? count : spend,
              value: by === "spend" ? r.spend_cents : r.orders,
              text: by === "spend" ? spend : count,
            };
          })}
        />
      </ReportSection>
      <ReportSection
        title={t("newReturning")}
        hint={t("newReturningHint")}
        report="new-returning"
        range={range}
        empty={customers === 0}
      >
        <Chart
          name={t("newReturning")}
          series={[t("new"), t("returning")]}
          points={months.map((m) => ({
            label: day(m.start, "MMM yy"),
            title: day(m.start, "MMMM yyyy"),
            values: [
              { value: m.new, text: String(m.new) },
              { value: m.returning, text: String(m.returning) },
            ],
          }))}
        />
        <TableView
          caption={t("newReturning")}
          header={[t("month"), t("new"), t("returning")]}
          rows={months.map((m) => [day(m.start, "MMMM yyyy"), String(m.new), String(m.returning)])}
        />
      </ReportSection>
      <ReportSection
        title={t("spendByService")}
        report="customer-services"
        range={range}
        empty={report.services.length === 0}
      >
        <BarList rows={await serviceRows(report.services)} />
      </ReportSection>
    </div>
  );
}
