"use server";

import { z } from "zod";
import { recordAudit } from "@/features/admin/auth/audit";
import { getActionStaff } from "@/features/admin/auth/session";
import { csvDownload } from "@/features/admin/catalog/csv";
import { safeText } from "@/features/admin/customers/csv";
import { createAction, fail, ok } from "@/lib/action";
import { shopDateKey } from "@/lib/dates";
import { getCustomerReport, getSalesReport, getTopCustomers } from "./queries";
import { RANGES, TOP_ORDERS } from "./range";

const REPORTS = [
  "sales",
  "sales-services",
  "products",
  "designs",
  "top-customers",
  "new-returning",
  "customer-services",
] as const;
export type ReportName = (typeof REPORTS)[number];
const exportSchema = z.object({
  report: z.enum(REPORTS),
  range: z.enum(RANGES),
  by: z.enum(TOP_ORDERS).default("spend"),
});
const EXPORT_CUSTOMERS = 100;

const rupees = (cents: number) => (cents / 100).toFixed(2);

async function table({ report, range, by }: z.output<typeof exportSchema>) {
  switch (report) {
    case "sales": {
      const { bucket, series } = await getSalesReport(range);
      return {
        header: [`Start of ${bucket}`, "Orders", "Revenue (LKR)"],
        rows: series.map((r) => [r.start, r.orders, rupees(r.revenue_cents)]),
      };
    }
    case "sales-services":
    case "customer-services": {
      const sales = report === "sales-services";
      const { services } = await (sales ? getSalesReport(range) : getCustomerReport(range));
      return {
        header: ["Service", "Orders", sales ? "Revenue (LKR)" : "Spend (LKR)"],
        rows: services.map((r) => [safeText(r.name ?? r.key), r.orders, rupees(r.revenue_cents)]),
      };
    }
    case "products":
      return {
        header: ["Product", "Quantity", "Sales (LKR)"],
        rows: (await getSalesReport(range)).products.map((r) => [
          safeText(r.name),
          r.qty,
          rupees(r.revenue_cents),
        ]),
      };
    case "designs":
      return {
        header: ["Design", "Orders", "Revenue (LKR)"],
        rows: (await getSalesReport(range)).designs.map((r) => [
          safeText(r.name),
          r.orders,
          rupees(r.revenue_cents),
        ]),
      };
    case "top-customers":
      return {
        header: ["Name", "Phone", "Orders", "Completed", "Spend (LKR)"],
        rows: (await getTopCustomers(range, by, EXPORT_CUSTOMERS)).map((r) => [
          safeText(r.name),
          r.phone,
          r.orders,
          r.completed,
          rupees(r.spend_cents),
        ]),
      };
    case "new-returning":
      return {
        header: ["Month", "New customers", "Returning customers"],
        rows: (await getCustomerReport(range)).months.map((r) => [
          r.start.slice(0, 7),
          r.new,
          r.returning,
        ]),
      };
  }
}

// UTF-8 with BOM for Excel (§11.5). Audited like the customer export: what, never the rows.
const runExport = createAction(exportSchema, async (input) => {
  const staff = await getActionStaff("manager");
  if (!staff) return fail("forbidden");
  const { header, rows } = await table(input);
  await recordAudit(staff, {
    action: "reports.export",
    table: input.report === "top-customers" ? "customers" : "orders",
    diff: { report: input.report, range: input.range, rows: rows.length },
  });
  const file = csvDownload(`${input.report}-${input.range}-${shopDateKey()}`, header, rows);
  return ok({ name: file.name, content: file.download });
});

export async function exportReportCsv(input: unknown) {
  return runExport(input);
}
