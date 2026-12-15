"use client";

import { ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { ResponsiveList, type ListColumn } from "@/components/admin/responsive-list";
import { Button } from "@/components/ui/button";
import type { StaffRole } from "@/features/admin/auth/rules";
import { StatusBadge } from "@/features/tracking/components/status-badge";
import { cn } from "@/lib/cn";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { setOrderStatus } from "../actions";
import type { OrderStatus } from "../filters";
import {
  isClosed,
  orderActions,
  primaryAction,
  toActionable,
  transitionKey,
  type TransitionTable,
} from "../next-actions";
import type { OrderRow } from "../queries";
import { useActionLabel } from "./order-actions";
import { useOrderAction } from "./use-order-action";

const SWIPE_PX = 96;
const DATE = "d MMM, h:mm a";
const href = (row: OrderRow) => `/admin/orders/${row.id}`;

type NextStep = { label: string; to: OrderStatus } | null;

/** The one-tap next step for a row: plain forward moves only (dispatch needs the detail page). */
function useNextStep(transitions: TransitionTable, role: StaffRole) {
  const label = useActionLabel();
  return (row: OrderRow) => {
    const actionable = toActionable(row);
    const rules = transitions[transitionKey(row.kind, row.status)] ?? [];
    const primary = primaryAction(actionable, orderActions(actionable, rules, role));
    return primary?.type === "advance" ? { label: label(primary), to: primary.to } : null;
  };
}

function NextStepButton({ row, label, to }: { row: OrderRow; label: string; to: OrderStatus }) {
  const t = useTranslations("admin.orders.actions");
  const ts = useTranslations("tracking.status");
  const { pending, run } = useOrderAction();
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        run(
          () => setOrderStatus({ orderId: row.id, to }),
          t("moved", { code: row.code, status: ts(to) }),
        )
      }
    >
      <ArrowRight aria-hidden="true" />
      {pending ? t("working") : label}
    </Button>
  );
}

function Total({ row }: { row: OrderRow }) {
  const t = useTranslations("admin.orders");
  return (
    <span className="flex flex-col items-end">
      <span className="tabular-nums">{formatLKR(row.total_cents)}</span>
      {row.delivery_fee_pending && (
        <span className="text-small font-medium text-warning">{t("feePending")}</span>
      )}
    </span>
  );
}

/** Phone card; swiping it right runs the next step (the button does the same). */
function OrderCard({ row, next }: { row: OrderRow; next: NextStep }) {
  const t = useTranslations("admin.orders");
  const ts = useTranslations("tracking.status");
  const { pending, run } = useOrderAction();
  const start = useRef<{ x: number; y: number } | null>(null);
  const [dx, setDx] = useState(0);

  const swipe = {
    onPointerDown: (e: PointerEvent) => {
      if (next && e.pointerType !== "mouse") start.current = { x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: PointerEvent) => {
      if (!start.current) return;
      const x = e.clientX - start.current.x;
      // Vertical scrolling wins: give up once the finger moves more up/down than sideways.
      if (Math.abs(e.clientY - start.current.y) > Math.abs(x)) {
        start.current = null;
        setDx(0);
        return;
      }
      setDx(Math.max(0, Math.min(x, SWIPE_PX * 1.5)));
    },
    onPointerUp: () => {
      if (next && dx >= SWIPE_PX && !pending) {
        run(
          () => setOrderStatus({ orderId: row.id, to: next.to }),
          t("actions.moved", { code: row.code, status: ts(next.to) }),
        );
      }
      start.current = null;
      setDx(0);
    },
    onPointerCancel: () => {
      start.current = null;
      setDx(0);
    },
  };

  return (
    <article
      {...swipe}
      style={dx ? { transform: `translateX(${dx}px)` } : undefined}
      className={cn(
        "flex touch-pan-y flex-col gap-3 rounded-2xl border border-border bg-surface p-4 transition-transform",
        dx >= SWIPE_PX && "border-brand",
        isClosed(row.status) && "opacity-80",
      )}
      data-order-code={row.code}
    >
      <div className="flex items-start justify-between gap-3">
        <Link
          href={href(row)}
          className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg text-h3 text-text-primary"
        >
          {row.code}
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-secondary" />
        </Link>
        <StatusBadge status={row.status} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body-lg text-text-primary">{row.name}</span>
          <span className="text-body text-text-secondary">
            {t(`kind.${row.kind}`)}
            {row.fulfilment && <> · {t(`fulfilment.${row.fulfilment}`)}</>}
          </span>
          <span className="text-small text-text-secondary">
            {formatInShopTime(row.placed_at, DATE)}
          </span>
        </div>
        <span className="text-body-lg font-semibold">
          <Total row={row} />
        </span>
      </div>
      {next && <NextStepButton row={row} label={next.label} to={next.to} />}
    </article>
  );
}

export function OrdersList({
  rows,
  transitions,
  role,
}: {
  rows: OrderRow[];
  transitions: TransitionTable;
  role: StaffRole;
}) {
  const t = useTranslations("admin.orders");
  const nextStep = useNextStep(transitions, role);

  const columns = useMemo<ListColumn<OrderRow>[]>(
    () => [
      {
        id: "code",
        header: t("columns.code"),
        cell: ({ row }) => (
          <Link
            href={href(row.original)}
            className="font-semibold text-text-primary underline-offset-4 hover:underline"
          >
            {row.original.code}
          </Link>
        ),
      },
      {
        id: "customer",
        header: t("columns.customer"),
        cell: ({ row }) => (
          <span className="flex flex-col">
            <span className="text-text-primary">{row.original.name}</span>
            {row.original.phone.startsWith("+") && (
              <span className="text-small text-text-secondary tabular-nums">
                {formatPhone(row.original.phone)}
              </span>
            )}
          </span>
        ),
      },
      { id: "kind", header: t("columns.kind"), cell: ({ row }) => t(`kind.${row.original.kind}`) },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "fulfilment",
        header: t("columns.fulfilment"),
        cell: ({ row }) =>
          row.original.fulfilment ? t(`fulfilment.${row.original.fulfilment}`) : "—",
      },
      {
        id: "payment",
        header: t("columns.payment"),
        cell: ({ row }) =>
          row.original.payment_method
            ? t(`method.${row.original.payment_method}`)
            : t("method.none"),
      },
      { id: "total", header: t("columns.total"), cell: ({ row }) => <Total row={row.original} /> },
      {
        id: "placed",
        header: t("columns.placed"),
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {formatInShopTime(row.original.placed_at, DATE)}
          </span>
        ),
      },
      {
        id: "next",
        header: t("columns.next"),
        cell: ({ row }) => {
          const next = nextStep(row.original);
          return next ? (
            <NextStepButton row={row.original} label={next.label} to={next.to} />
          ) : null;
        },
      },
    ],
    [t, nextStep],
  );

  return (
    <ResponsiveList
      rows={rows}
      getKey={(row) => row.id}
      rowHref={href}
      renderCard={(row) => <OrderCard row={row} next={nextStep(row)} />}
      columns={columns}
      caption={t("title")}
      storageKey="up-admin-orders-columns"
      chooserLabel={t("columns.chooser")}
      chooserTitle={t("columns.chooserTitle")}
      fixedColumns={["code", "status"]}
      rowClassName={(row) => (isClosed(row.status) ? "text-text-secondary" : undefined)}
    />
  );
}
