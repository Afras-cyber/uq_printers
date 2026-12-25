import "server-only";
import { z } from "zod";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import { rangeDates, type ReportRange, type TopOrder } from "./range";

const serviceRow = z.object({
  key: z.string(),
  name: z.string().nullable(),
  orders: z.number(),
  revenue_cents: z.number(),
});
const salesSchema = z.object({
  bucket: z.enum(["day", "week", "month"]),
  orders: z.number(),
  revenue_cents: z.number(),
  series: z.array(z.object({ start: z.string(), orders: z.number(), revenue_cents: z.number() })),
  services: z.array(serviceRow),
  products: z.array(
    z.object({
      id: z.string().nullable(),
      name: z.string(),
      qty: z.number(),
      revenue_cents: z.number(),
    }),
  ),
  designs: z.array(
    z.object({ id: z.string(), name: z.string(), orders: z.number(), revenue_cents: z.number() }),
  ),
});
const customerSchema = z.object({
  customers: z.number(),
  repeat_customers: z.number(),
  completed_orders: z.number(),
  average_cents: z.number(),
  months: z.array(z.object({ start: z.string(), new: z.number(), returning: z.number() })),
  services: z.array(serviceRow),
});
export type SalesReport = z.infer<typeof salesSchema>;
export type CustomerReport = z.infer<typeof customerSchema>;
export type ServiceRow = z.infer<typeof serviceRow>;

// The generated argument types are not nullable, but a null start means "all time".
const args = (range: ReportRange) => {
  const { from, to } = rangeDates(range);
  return { p_from: from as string, p_to: to };
};

/** Each RPC checks for owner or manager itself (§11.3). */
export async function getSalesReport(range: ReportRange): Promise<SalesReport> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sales_report", args(range));
  if (error) throw new QueryError("getSalesReport", error);
  return salesSchema.parse(data);
}

export async function getCustomerReport(range: ReportRange): Promise<CustomerReport> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("customer_report", args(range));
  if (error) throw new QueryError("getCustomerReport", error);
  return customerSchema.parse(data);
}

export async function getTopCustomers(range: ReportRange, by: TopOrder, limit = 10) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("top_customers", {
    ...args(range),
    p_limit: limit,
    p_order_by: by,
  });
  if (error) throw new QueryError("getTopCustomers", error);
  return data;
}
