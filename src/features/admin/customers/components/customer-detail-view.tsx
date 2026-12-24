import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import type { Staff } from "@/features/admin/auth/session";
import { DetailSection } from "@/features/admin/orders/components/detail-section";
import { StatusBadge } from "@/features/tracking/components/status-badge";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { canSeeSpend, segmentsOf } from "../filters";
import type { CustomerDetail } from "../queries";
import { AnonymizeControl, BlockControl, MergeControl, WhatsappControl } from "./customer-controls";
import { CustomerNoteForm } from "./customer-note-form";
import { TagsEditor } from "./tags-editor";
import { QuickActions } from "./quick-actions";

const DATE = "d MMM yyyy";
const DATE_TIME = "d MMM yyyy, h:mm a";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col rounded-xl bg-surface-alt px-3 py-2">
      <dt className="text-small text-text-secondary">{label}</dt>
      <dd className="text-h3 tabular-nums text-text-primary">{value}</dd>
    </div>
  );
}

/**
 * /admin/customers/[id] (§11.2a). Staff see contact details, counts, orders and notes;
 * owner and manager also see spend and can edit tags, block, merge; the owner can anonymise.
 */
export async function CustomerDetailView({
  detail,
  staff,
}: {
  detail: CustomerDetail;
  staff: Staff;
}) {
  const t = await getTranslations("admin.customers.detail");
  const tk = await getTranslations("admin.orders.kind");
  const ts = await getTranslations("admin.customers.segments");
  const { customer, orders, ordersTotal, notes, summary, staffNames } = detail;
  const manage = canSeeSpend(staff.role);
  const name = customer.name ?? t("noName");
  const serviceName = (key: string, fallback: string | null) =>
    key === "shop" ? tk("shop") : key === "mobile-reload" ? tk("reload") : (fallback ?? key);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text-primary">{name}</h1>
        <p className="text-body-lg tabular-nums text-text-primary">
          {formatPhone(customer.phone_e164)}
          {customer.whatsapp_phone && (
            <span className="text-text-secondary">
              {" · "}
              {t("whatsappNumber", { phone: formatPhone(customer.whatsapp_phone) })}
            </span>
          )}
        </p>
        {customer.email && (
          <p className="text-body break-all text-text-secondary">{customer.email}</p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {segmentsOf(customer).map((s) => (
            <Badge key={s} variant={s === "blocked" ? "danger" : s === "vip" ? "brand" : "neutral"}>
              {ts(s)}
            </Badge>
          ))}
          {customer.tags
            .filter((tag) => tag !== "vip")
            .map((tag) => (
              <Badge key={tag} variant="neutral">
                {tag}
              </Badge>
            ))}
          {customer.marketing_opt_in && <Badge variant="success">{t("optIn")}</Badge>}
        </div>
        {customer.is_blocked && customer.blocked_reason && (
          <p className="text-body text-danger">
            {t("blockedReason", { reason: customer.blocked_reason })}
          </p>
        )}
        <QuickActions phone={customer.phone_e164} whatsapp={customer.whatsapp_phone} name={name} />
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          <DetailSection title={t("stats")}>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label={t("orders")} value={customer.orders_count} />
              <Stat label={t("completed")} value={customer.completed_orders_count} />
              <Stat label={t("cancelled")} value={customer.cancelled_orders_count} />
              {summary.spend && (
                <>
                  <Stat label={t("spend")} value={formatLKR(summary.spend.lifetime_cents)} />
                  <Stat label={t("average")} value={formatLKR(summary.spend.average_cents)} />
                  <Stat label={t("largest")} value={formatLKR(summary.spend.largest_cents)} />
                </>
              )}
            </dl>
            <p className="text-small text-text-secondary">
              {customer.first_order_at &&
                t("since", { date: formatInShopTime(customer.first_order_at, DATE) })}
              {customer.last_order_at && (
                <> · {t("last", { date: formatInShopTime(customer.last_order_at, DATE) })}</>
              )}
            </p>
            {manage && <p className="text-small text-text-secondary">{t("spendNote")}</p>}
          </DetailSection>

          <DetailSection title={t("services")}>
            {summary.services.length === 0 ? (
              <p className="text-body text-text-secondary">{t("noServices")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {summary.services.map((s) => (
                  <li key={s.key} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-body text-text-primary">
                      {serviceName(s.key, s.name)}
                    </span>
                    <span className="text-body tabular-nums text-text-secondary">
                      {t("serviceOrders", { count: s.orders })}
                      {s.spend_cents != null && <> · {formatLKR(s.spend_cents)}</>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </DetailSection>

          <DetailSection
            title={t("history")}
            description={
              ordersTotal > orders.length
                ? t("historyShown", { shown: orders.length, total: ordersTotal })
                : undefined
            }
          >
            {orders.length === 0 ? (
              <p className="text-body text-text-secondary">{t("noOrders")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {orders.map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="flex min-w-0 flex-col">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="min-h-11 content-center font-semibold text-text-primary underline-offset-4 hover:underline"
                      >
                        {order.code}
                      </Link>
                      <span className="text-small text-text-secondary">
                        {tk(order.kind)} · {formatInShopTime(order.placed_at, DATE_TIME)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusBadge status={order.status} />
                      <span className="tabular-nums">{formatLKR(order.total_cents)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </DetailSection>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <DetailSection title={t("notes")}>
            <CustomerNoteForm customerId={customer.id} />
            {notes.length === 0 ? (
              <p className="text-body text-text-secondary">{t("noNotes")}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-xl bg-surface-alt px-3 py-2">
                    <p className="text-body whitespace-pre-line text-text-primary">{note.body}</p>
                    <p className="text-small text-text-secondary">
                      {(note.staff_id && staffNames[note.staff_id]) || t("formerStaff")} ·{" "}
                      {formatInShopTime(note.created_at, DATE_TIME)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </DetailSection>

          {manage && (
            <DetailSection title={t("manage")}>
              <TagsEditor customerId={customer.id} tags={customer.tags} />
              <WhatsappControl customerId={customer.id} current={customer.whatsapp_phone} />
              <BlockControl customerId={customer.id} blocked={customer.is_blocked} name={name} />
              <MergeControl customerId={customer.id} name={name} />
              {staff.role === "owner" && <AnonymizeControl customerId={customer.id} name={name} />}
            </DetailSection>
          )}
        </div>
      </div>
    </div>
  );
}
