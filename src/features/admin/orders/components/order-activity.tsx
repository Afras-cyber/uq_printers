import { useTranslations } from "next-intl";
import { formatInShopTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import type { OrderDetail } from "../queries";
import { DetailSection } from "./detail-section";
import { ThreadForm } from "./thread-form";

const DATE = "d MMM, h:mm a";

/** Messages the customer sees on the track page. */
export function OrderMessages({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders");
  const { messages, staffNames, order } = detail;
  return (
    <DetailSection
      title={t("messages.title")}
      description={t("messages.description")}
      id="order-messages"
    >
      {messages.length === 0 && (
        <p className="text-body text-text-secondary">{t("messages.empty")}</p>
      )}
      <ol className="flex flex-col gap-3">
        {messages.map((m) => (
          <li
            key={m.id}
            className={cn(
              "flex max-w-[85%] flex-col gap-1 rounded-2xl px-3 py-2",
              m.from_staff ? "self-end bg-brand-soft" : "self-start bg-surface-alt",
            )}
          >
            <span className="text-small font-medium text-text-secondary">
              {m.from_staff
                ? t("messages.fromShop", {
                    name: (m.staff_id && staffNames[m.staff_id]) || t("timeline.formerStaff"),
                  })
                : t("messages.fromCustomer")}{" "}
              · {formatInShopTime(m.created_at, DATE)}
            </span>
            <span className="text-body break-words whitespace-pre-line text-text-primary">
              {m.body}
            </span>
          </li>
        ))}
      </ol>
      <ThreadForm orderId={order.id} kind="messages" />
    </DetailSection>
  );
}

/** Internal staff notes (never shown to the customer). */
export function OrderNotes({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders");
  const { notes, staffNames, order } = detail;
  return (
    <DetailSection title={t("notes.title")} description={t("notes.description")} id="order-notes">
      {notes.length === 0 && <p className="text-body text-text-secondary">{t("notes.empty")}</p>}
      <ol className="flex flex-col gap-3">
        {notes.map((n) => (
          <li key={n.id} className="flex flex-col gap-1 border-l-2 border-border pl-3">
            <span className="text-small font-medium text-text-secondary">
              {(n.staff_id && staffNames[n.staff_id]) || t("timeline.formerStaff")} ·{" "}
              {formatInShopTime(n.created_at, DATE)}
            </span>
            <span className="text-body break-words whitespace-pre-line text-text-primary">
              {n.body}
            </span>
          </li>
        ))}
      </ol>
      <ThreadForm orderId={order.id} kind="notes" />
    </DetailSection>
  );
}

/** Every status change with who made it and the note (reasons for cancel, reject, …). */
export function OrderTimeline({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders.timeline");
  const ts = useTranslations("tracking.status");
  const { events, staffNames } = detail;
  return (
    <DetailSection title={t("title")} id="order-timeline">
      <ol className="flex flex-col gap-3">
        {events.map((e) => (
          <li key={e.id} className="flex flex-col gap-0.5 border-l-2 border-brand pl-3">
            <span className="text-body font-medium text-text-primary">{ts(e.to_status)}</span>
            <span className="text-small text-text-secondary">
              {formatInShopTime(e.created_at, DATE)} ·{" "}
              {e.actor_type === "staff"
                ? t("staff", { name: (e.actor_id && staffNames[e.actor_id]) || t("formerStaff") })
                : t(e.actor_type === "customer" ? "customer" : "system")}
            </span>
            {e.note && <span className="text-body break-words text-text-primary">{e.note}</span>}
          </li>
        ))}
      </ol>
    </DetailSection>
  );
}
