import messages from "../../../src/messages/en.json" with { type: "json" };
import { formatLKR } from "../../../src/lib/money.ts";

// One row of claim_outbox().
export type OutboxEmail = {
  id: string;
  template:
    | "order_received"
    | "quote_ready"
    | "slip_rejected"
    | "payment_confirmed"
    | "dispatched"
    | "ready_for_pickup";
  to: string;
  name: string;
  code: string;
  kind: "shop" | "quote" | "reload";
  total_cents: number;
  delivery_fee_pending: boolean;
  courier_name: string | null;
  tracking_number: string | null;
  valid_until: string | null;
  reject_reason: string | null;
  shop_name: string;
  shop_phone: string | null;
  shop_address: string | null;
};

const t = messages.emails;

function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function shopDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

/** The label and value lines under the message; empty values are left out. */
function details(email: OutboxEmail): [string, string][] {
  const rows: [string, string | null][] = [[t.labels.order, email.code]];
  // A new quote request has no price yet.
  if (!(email.template === "order_received" && email.kind === "quote")) {
    const total = formatLKR(email.total_cents);
    rows.push([
      t.labels.total,
      email.delivery_fee_pending ? fill(t.totalPlusDelivery, { total }) : total,
    ]);
  }
  if (email.template === "quote_ready" && email.valid_until) {
    rows.push([t.labels.validUntil, shopDate(email.valid_until)]);
  } else if (email.template === "slip_rejected") {
    rows.push([t.labels.reason, email.reject_reason]);
  } else if (email.template === "dispatched") {
    rows.push([t.labels.courier, email.courier_name], [t.labels.tracking, email.tracking_number]);
  } else if (email.template === "ready_for_pickup") {
    rows.push([t.labels.address, email.shop_address]);
  }
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

/** Subject, plain text and HTML of one email. Everything a customer typed is escaped. */
export function renderEmail(email: OutboxEmail, siteUrl: string) {
  const copy = t.templates[email.template];
  const body =
    email.template === "order_received" ? t.templates.order_received.body[email.kind] : copy.body;
  const values = { name: email.name, code: email.code, shop: email.shop_name };
  const link = `${siteUrl.replace(/\/$/, "")}/track/${encodeURIComponent(email.code)}`;
  const greeting = fill(t.greeting, values);
  const message = fill(body as string, values);
  const rows = details(email);
  const footer = [
    email.shop_phone
      ? fill(t.questionsPhone, { ...values, phone: email.shop_phone })
      : fill(t.questions, values),
    email.shop_name,
  ];

  const text = [
    greeting,
    message,
    rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
    `${t.trackAction}: ${link}`,
    footer.join("\n"),
  ].join("\n\n");

  const paragraph = (content: string) => `<p>${content}</p>`;
  const html = `<!doctype html><html lang="en"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${[
    paragraph(escapeHtml(greeting)),
    paragraph(escapeHtml(message)),
    paragraph(
      rows
        .map(([label, value]) => `${escapeHtml(label)}: <strong>${escapeHtml(value)}</strong>`)
        .join("<br>"),
    ),
    paragraph(`<a href="${escapeHtml(link)}">${escapeHtml(t.trackAction)}</a>`),
    paragraph(footer.map(escapeHtml).join("<br>")),
  ].join("")}</body></html>`;

  return { subject: fill(copy.subject, values), text, html };
}
