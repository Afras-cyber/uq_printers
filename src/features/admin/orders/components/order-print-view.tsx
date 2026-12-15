import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { formatInShopTime } from "@/lib/dates";
import { publicEnv } from "@/lib/env";
import { formatLKR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import { getOrderDetail } from "../queries";
import { PrintButton } from "./print-button";
import { QrCode } from "./qr-code";

function addressLines(address: unknown): string[] {
  if (!address || typeof address !== "object" || Array.isArray(address)) return [];
  return Object.values(address).filter(
    (v): v is string => typeof v === "string" && v.trim() !== "",
  );
}

/**
 * /admin/orders/[id]/print (Plan §11.5): a compact A5 packing slip and a courier label with a
 * QR code that opens the order in the admin panel. The shell is hidden when printing.
 */
export async function OrderPrintView({ id }: { id: string }) {
  const supabase = await createClient();
  const [detail, shop, t, tk] = await Promise.all([
    getOrderDetail(id),
    supabase.from("shop_settings").select("shop_name, phone, address").single(),
    getTranslations("admin.orders"),
    getTranslations("admin.orders.print"),
  ]);
  if (!detail) notFound();
  if (shop.error) throw new QueryError("OrderPrintView.shop", shop.error);

  const { order, items, quote } = detail;
  const realPhone = order.phone.startsWith("+");
  const address = addressLines(order.address);
  const adminUrl = new URL(`/admin/orders/${order.id}`, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
  const lines =
    items.length > 0
      ? items.map((i) => ({ key: i.id, label: `${i.qty} × ${i.name}`, cents: i.line_total_cents }))
      : (quote?.quote_lines ?? []).map((l) => ({
          key: l.id,
          label: l.label,
          cents: l.amount_cents,
        }));

  return (
    <div className="flex flex-col gap-6">
      {/* A5 paper; the screen view keeps the normal page width. */}
      <style>{"@page { size: A5; margin: 10mm; }"}</style>
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link
          href={`/admin/orders/${order.id}`}
          className={buttonVariants({ variant: "secondary" })}
        >
          <ArrowLeft aria-hidden="true" />
          {tk("back")}
        </Link>
        <PrintButton />
      </div>
      <h1 className="text-h2 text-text-primary print:hidden">{tk("heading")}</h1>

      <section
        aria-labelledby="slip-heading"
        className="mx-auto flex w-full max-w-[148mm] flex-col gap-4 rounded-2xl border border-border bg-surface p-6 print:max-w-none print:rounded-none print:border-0 print:p-0"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="slip-heading" className="text-h3">
              {tk("slip")} · {order.code}
            </h2>
            <p className="text-body text-text-secondary">
              {formatInShopTime(order.placed_at, "d MMM yyyy, h:mm a")} · {t(`kind.${order.kind}`)}
              {order.fulfilment && <> · {t(`fulfilment.${order.fulfilment}`)}</>}
            </p>
          </div>
          <p className="text-right text-body font-semibold">{shop.data.shop_name}</p>
        </div>
        <p className="text-body">
          {order.name}
          {realPhone && <> · {formatPhone(order.phone)}</>}
        </p>
        <table className="w-full text-left text-body">
          <tbody className="divide-y divide-border">
            {lines.map((line) => (
              <tr key={line.key}>
                <td className="py-1.5 pr-4">{line.label}</td>
                <td className="py-1.5 text-right tabular-nums">{formatLKR(line.cents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="pt-3 text-left">
                {t("fees.total")}
              </th>
              <td className="pt-3 text-right font-semibold tabular-nums">
                {formatLKR(order.total_cents)}
              </td>
            </tr>
          </tfoot>
        </table>
        <p className="text-body text-text-secondary">
          {order.payment_method ? t(`method.${order.payment_method}`) : t("method.none")}
        </p>
        {order.notes && (
          <p className="text-body">
            <span className="font-medium">{tk("notes")}: </span>
            {order.notes}
          </p>
        )}
      </section>

      <section
        aria-labelledby="label-heading"
        className="mx-auto flex w-full max-w-[148mm] break-before-page flex-col gap-4 rounded-2xl border-2 border-dashed border-border bg-surface p-6 print:max-w-none print:rounded-none print:border-text-primary"
      >
        <h2 id="label-heading" className="sr-only">
          {tk("label")}
        </h2>
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-small font-medium tracking-wide text-text-secondary uppercase">
              {tk("to")}
            </p>
            <p className="text-h3">{order.name}</p>
            {realPhone && <p className="text-body-lg tabular-nums">{formatPhone(order.phone)}</p>}
            {address.map((line) => (
              <p key={line} className="text-body-lg">
                {line}
              </p>
            ))}
            {detail.areaName && <p className="text-body-lg">{detail.areaName}</p>}
            {order.fulfilment === "pickup" && <p className="text-body-lg">{tk("pickup")}</p>}
          </div>
          <figure className="flex shrink-0 flex-col items-center gap-1">
            <QrCode
              value={adminUrl}
              label={tk("qrAlt", { code: order.code })}
              className="size-28"
            />
            <figcaption className="text-small text-text-secondary">{tk("scan")}</figcaption>
          </figure>
        </div>
        <p className="text-h2 tracking-wider">{order.code}</p>
        <div className="flex flex-col gap-0.5 border-t border-border pt-3">
          <p className="text-small font-medium tracking-wide text-text-secondary uppercase">
            {tk("from")}
          </p>
          <p className="text-body">{shop.data.shop_name}</p>
          {shop.data.address && <p className="text-body">{shop.data.address}</p>}
          {shop.data.phone && <p className="text-body tabular-nums">{shop.data.phone}</p>}
        </div>
      </section>
    </div>
  );
}
