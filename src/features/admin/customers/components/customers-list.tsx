"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ResponsiveList, type ListColumn } from "@/components/admin/responsive-list";
import { Badge } from "@/components/ui/badge";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { segmentsOf, type Segment } from "../filters";
import type { CustomerListRow } from "../queries";
import { QuickActions } from "./quick-actions";

const DATE = "d MMM yyyy";
const href = (row: CustomerListRow) => `/admin/customers/${row.id}`;

function SegmentBadges({ row, now }: { row: CustomerListRow; now: Date }) {
  const t = useTranslations("admin.customers.segments");
  const variant = (s: Segment) =>
    s === "blocked" ? "danger" : s === "vip" ? "brand" : s === "lapsed" ? "warning" : "neutral";
  return (
    <span className="flex flex-wrap gap-1.5">
      {segmentsOf(row, now).map((s) => (
        <Badge key={s} variant={variant(s)}>
          {t(s)}
        </Badge>
      ))}
    </span>
  );
}

function CustomerCard({
  row,
  withSpend,
  now,
}: {
  row: CustomerListRow;
  withSpend: boolean;
  now: Date;
}) {
  const t = useTranslations("admin.customers");
  const name = row.name ?? t("noName");
  return (
    <article
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
      data-customer-id={row.id}
    >
      <div className="flex items-start justify-between gap-3">
        <Link
          href={href(row)}
          className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg text-h3 text-text-primary"
        >
          <span className="truncate">{name}</span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-secondary" />
        </Link>
        {withSpend && row.lifetime_spend_cents != null && (
          <span className="text-body-lg font-semibold tabular-nums">
            {formatLKR(row.lifetime_spend_cents)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-body tabular-nums text-text-primary">
          {formatPhone(row.phone_e164)}
        </span>
        <span className="text-body text-text-secondary">
          {t("ordersCount", { count: row.orders_count })}
          {row.last_order_at && (
            <> · {t("lastOrder", { date: formatInShopTime(row.last_order_at, DATE) })}</>
          )}
        </span>
      </div>
      <SegmentBadges row={row} now={now} />
      <QuickActions phone={row.phone_e164} whatsapp={row.whatsapp_phone} name={name} compact />
    </article>
  );
}

export function CustomersList({
  rows,
  withSpend,
  nowIso,
}: {
  rows: CustomerListRow[];
  withSpend: boolean;
  /** Server time, so the lapsed badge matches the server's segment filter. */
  nowIso: string;
}) {
  const t = useTranslations("admin.customers");
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const columns = useMemo<ListColumn<CustomerListRow>[]>(() => {
    const list: ListColumn<CustomerListRow>[] = [
      {
        id: "name",
        header: t("columns.name"),
        cell: ({ row }) => (
          <Link
            href={href(row.original)}
            className="font-semibold text-text-primary underline-offset-4 hover:underline"
          >
            {row.original.name ?? t("noName")}
          </Link>
        ),
      },
      {
        id: "phone",
        header: t("columns.phone"),
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatPhone(row.original.phone_e164)}
          </span>
        ),
      },
      {
        id: "orders",
        header: t("columns.orders"),
        cell: ({ row }) => <span className="tabular-nums">{row.original.orders_count}</span>,
      },
      {
        id: "last",
        header: t("columns.last"),
        cell: ({ row }) =>
          row.original.last_order_at ? (
            <span className="whitespace-nowrap">
              {formatInShopTime(row.original.last_order_at, DATE)}
            </span>
          ) : (
            "—"
          ),
      },
    ];
    if (withSpend) {
      list.push({
        id: "spend",
        header: t("columns.spend"),
        cell: ({ row }) => (
          <span className="tabular-nums">{formatLKR(row.original.lifetime_spend_cents ?? 0)}</span>
        ),
      });
    }
    list.push(
      {
        id: "segments",
        header: t("columns.segments"),
        cell: ({ row }) => <SegmentBadges row={row.original} now={now} />,
      },
      {
        id: "actions",
        header: t("columns.actions"),
        cell: ({ row }) => (
          <QuickActions
            phone={row.original.phone_e164}
            whatsapp={row.original.whatsapp_phone}
            name={row.original.name ?? t("noName")}
            compact
          />
        ),
      },
    );
    return list;
  }, [t, withSpend, now]);

  return (
    <ResponsiveList
      rows={rows}
      getKey={(row) => row.id}
      rowHref={href}
      renderCard={(row) => <CustomerCard row={row} withSpend={withSpend} now={now} />}
      columns={columns}
      caption={t("title")}
      storageKey="up-admin-customers-columns"
      chooserLabel={t("columns.chooser")}
      chooserTitle={t("columns.chooserTitle")}
      fixedColumns={["name"]}
      rowClassName={(row) => (row.is_blocked ? "text-text-secondary" : undefined)}
    />
  );
}
