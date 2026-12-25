import { ArrowRight, ScrollText } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { selectClass } from "@/features/admin/settings/components/settings-fields";
import { formatInShopTime } from "@/lib/dates";
import { describeDiff, fieldLabel, rowHref } from "../describe";
import { AUDIT_AREAS, auditFiltersToSearch, PAGE_SIZE, type AuditFilters } from "../filters";
import { listAuditActors, listAuditEntries, type AuditEntry } from "../queries";

async function Filters({ filters }: { filters: AuditFilters }) {
  const [t, actors] = await Promise.all([getTranslations("admin.audit"), listAuditActors()]);
  const label = "flex flex-col gap-1.5 text-body font-medium text-text-primary";
  return (
    <Form
      action="/admin/audit"
      scroll={false}
      className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto] lg:items-end"
    >
      <label className={label}>
        {t("filters.actor")}
        <select name="actor" defaultValue={filters.actor} className={selectClass}>
          <option value="">{t("filters.everyone")}</option>
          {actors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.name}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t("filters.area")}
        <select name="area" defaultValue={filters.area} className={selectClass}>
          <option value="">{t("filters.everything")}</option>
          {AUDIT_AREAS.map((area) => (
            <option key={area} value={area}>
              {t(`areas.${area}`)}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t("filters.from")}
        <Input type="date" name="from" defaultValue={filters.from} />
      </label>
      <label className={label}>
        {t("filters.to")}
        <Input type="date" name="to" defaultValue={filters.to} />
      </label>
      <Button type="submit">{t("filters.apply")}</Button>
    </Form>
  );
}

async function Entry({ entry }: { entry: AuditEntry }) {
  const t = await getTranslations("admin.audit");
  const { label, redacted, changes } = describeDiff(entry.diff);
  const actionKey = `actions.${entry.action.replaceAll(".", "_")}`;
  const tableKey = `tables.${entry.table_name}`;
  const action = t.has(actionKey) ? t(actionKey as "actions.update") : entry.action;
  const table = t.has(tableKey) ? t(tableKey as "tables.orders") : entry.table_name;
  // "Changed" needs an object; "Signed in" does not.
  const generic = ["insert", "update", "delete"].includes(entry.action);
  const title = [generic ? `${action}: ${table}` : action, label].filter(Boolean).join(" · ");
  const href = rowHref(entry.action, entry.table_name, entry.row_id);

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between md:gap-4">
        <span className="min-w-0 text-body-lg font-medium wrap-break-word text-text-primary">
          {href ? (
            <Link href={href} className="underline underline-offset-4">
              {title}
            </Link>
          ) : (
            title
          )}
        </span>
        <span className="shrink-0 text-body text-text-secondary">
          {entry.actor_label} ·{" "}
          <time dateTime={entry.created_at}>
            {formatInShopTime(entry.created_at, "d MMM yyyy, h:mm a")}
          </time>
        </span>
      </div>
      {redacted && <p className="text-body text-text-secondary">{t("redacted")}</p>}
      {changes.length > 0 && (
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-body text-accent underline underline-offset-4">
            {t("details", { count: changes.length })}
          </summary>
          <dl className="flex flex-col gap-2 pt-1">
            {changes.map((change) => (
              <div key={change.field} className="flex flex-col sm:flex-row sm:gap-4">
                <dt className="text-body text-text-secondary first-letter:uppercase sm:w-52 sm:shrink-0">
                  {fieldLabel(change.field)}
                </dt>
                <dd className="flex min-w-0 flex-wrap items-center gap-x-2 text-body break-all text-text-primary">
                  {generic && entry.action !== "insert" && <span>{change.from ?? t("empty")}</span>}
                  {!generic && change.from !== null && <span>{change.from}</span>}
                  {(entry.action === "update" || (!generic && change.from !== null)) && (
                    <>
                      <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                      <span className="sr-only">{t("changedTo")}</span>
                    </>
                  )}
                  {entry.action !== "delete" && <span>{change.to ?? t("empty")}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </li>
  );
}

/** /admin/audit: who changed what, newest first. */
export async function AuditView({ filters }: { filters: AuditFilters }) {
  const [t, { entries, hasMore }] = await Promise.all([
    getTranslations("admin.audit"),
    listAuditEntries(filters),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <Filters key={auditFiltersToSearch(filters)} filters={filters} />
      {entries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-center">
          <ScrollText aria-hidden="true" className="size-8 text-text-secondary" />
          <p className="text-body text-text-secondary">{t("noEntries")}</p>
          <Link
            href="/admin/audit"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            {t("filters.clear")}
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
      {hasMore && (
        <Link
          href={`/admin/audit${auditFiltersToSearch({ ...filters, limit: filters.limit + PAGE_SIZE })}`}
          scroll={false}
          className={buttonVariants({ variant: "secondary", className: "self-center" })}
        >
          {t("showMore")}
        </Link>
      )}
    </div>
  );
}
