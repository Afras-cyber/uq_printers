"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { OfferBar } from "@/components/shared/offer-bar";
import { BusyOverlay } from "@/components/ui/busy-overlay";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { offerCopy } from "@/features/offers/components/offer-copy";
import { formatInShopTime } from "@/lib/dates";
import { deleteOffer, saveOffer } from "../actions";
import type { EditableOffer } from "../queries";
import {
  fromShopLocal,
  offerFormSchema,
  toSaveOfferArgs,
  toShopLocal,
  type OfferFormValues,
} from "../schemas";
import type { ScopeCatalog } from "../scope";
import { ScopeBuilder } from "./scope-builder";

const centsToRupees = (cents: number | null | undefined) =>
  cents == null ? "" : String(cents / 100);

function initialValues(offer: EditableOffer | null): OfferFormValues {
  if (!offer) {
    return {
      title: "",
      kind: "percent",
      percent: "10",
      amount: "",
      startsAt: formatInShopTime(new Date(), "yyyy-MM-dd'T'HH:mm"),
      endsAt: "",
      minSubtotal: "",
      maxDiscount: "",
      showBanner: false,
      bannerText: "",
      autoApply: true,
      couponCode: "",
      maxUses: "",
      perPhoneLimit: "",
      stackable: true,
      isActive: true,
      targets: [{ type: "all", ref: null, isExclusion: false }],
    };
  }
  return {
    id: offer.id,
    title: offer.title,
    kind: offer.kind,
    percent: offer.kind === "percent" ? String(offer.value) : "",
    amount: offer.kind === "fixed" ? centsToRupees(offer.value) : "",
    startsAt: toShopLocal(offer.starts_at),
    endsAt: offer.ends_at ? toShopLocal(offer.ends_at) : "",
    minSubtotal: centsToRupees(offer.min_subtotal_cents),
    maxDiscount: centsToRupees(offer.max_discount_cents),
    showBanner: offer.show_banner,
    bannerText: offer.banner_text ?? "",
    autoApply: offer.auto_apply,
    couponCode: offer.coupon?.code ?? "",
    maxUses: offer.coupon?.max_uses ? String(offer.coupon.max_uses) : "",
    perPhoneLimit: offer.coupon?.per_phone_limit ? String(offer.coupon.per_phone_limit) : "",
    stackable: offer.stackable_with_free_delivery,
    isActive: offer.is_active,
    targets: offer.targets,
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 lg:p-6">
      <h2 className="text-h3 text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

const selectClass =
  "min-h-12 w-full rounded-lg border border-border bg-surface px-3 text-body-lg text-text-primary";
const checkClass = "flex min-h-11 items-center gap-3 text-body-lg text-text-primary";

export function OfferEditor({
  offer,
  catalog,
  canEdit,
}: {
  offer: EditableOffer | null;
  catalog: ScopeCatalog;
  canEdit: boolean;
}) {
  const t = useTranslations("admin.offers");
  const tOffers = useTranslations("offers");
  const router = useRouter();
  const [values, setValues] = useState<OfferFormValues>(() => initialValues(offer));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const [busyMessage, setBusyMessage] = useState("");

  const set = <K extends keyof OfferFormValues>(key: K, value: OfferFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const error = (key: string) =>
    errors[key] ? t(`errors.${errors[key]}` as "errors.tooLong") : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    const parsed = offerFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.reverse().map((issue) => [String(issue.path[0]), issue.message]),
        ),
      );
      toast.error(t("editor.saveFailed"));
      return;
    }
    setErrors({});
    setBusyMessage(t("editor.saving"));
    startTransition(async () => {
      const result = await saveOffer(values);
      if (!result.ok) {
        const fieldErrors = Object.fromEntries(
          Object.entries(result.fieldErrors ?? {}).map(([key, messages]) => [key, messages[0]]),
        );
        setErrors(fieldErrors);
        toast.error(t("editor.saveFailed"));
        return;
      }
      toast.success(t("editor.saved"));
      if (!offer) router.replace(`/admin/offers/${result.data.id}`);
      router.refresh();
    });
  }

  function remove() {
    if (!offer || !window.confirm(t("editor.deleteConfirm"))) return;
    setBusyMessage(t("editor.deleting"));
    startTransition(async () => {
      const result = await deleteOffer({ offerId: offer.id });
      if (result.ok) {
        toast.success(t("editor.deleted"));
        router.push("/admin/offers");
      } else if (result.code === "conflict") toast.error(t("editor.usedCantDelete"));
      else toast.error(t("editor.deleteFailed"));
    });
  }

  // Banner preview uses the public OfferBar and badge copy, so it reads exactly as customers see it.
  const previewArgs = offerFormSchema.safeParse(values);
  const previewOffer = previewArgs.success ? toSaveOfferArgs(previewArgs.data).p_offer : null;
  const badge = previewOffer
    ? offerCopy(
        {
          id: "preview",
          title: previewOffer.title,
          kind: previewOffer.kind,
          value: previewOffer.value,
          startsAt: previewOffer.starts_at,
          endsAt: previewOffer.ends_at,
          showBanner: true,
          bannerText: previewOffer.banner_text,
          minSubtotalCents: null,
          maxDiscountCents: null,
          autoApply: previewOffer.auto_apply,
          targets: [],
        },
        tOffers,
      ).badge
    : null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <BusyOverlay open={pending} message={busyMessage} />
      {!canEdit && <p className="text-body text-text-secondary">{t("editor.viewOnly")}</p>}
      <fieldset disabled={!canEdit || pending} className="contents">
        <Section title={t("editor.sections.details")}>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field
              id="offer-title"
              label={t("editor.title")}
              error={error("title")}
              className="lg:col-span-2"
            >
              {(control) => (
                <Input
                  {...control}
                  value={values.title}
                  maxLength={120}
                  onChange={(e) => set("title", e.target.value)}
                />
              )}
            </Field>
            <Field id="offer-kind" label={t("editor.kind")}>
              {(control) => (
                <select
                  {...control}
                  className={selectClass}
                  value={values.kind}
                  onChange={(e) => set("kind", e.target.value as OfferFormValues["kind"])}
                >
                  {(["percent", "fixed", "free_delivery"] as const).map((kind) => (
                    <option key={kind} value={kind}>
                      {t(`editor.kinds.${kind}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {values.kind === "percent" && (
              <Field id="offer-percent" label={t("editor.percent")} error={error("percent")}>
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    value={values.percent}
                    onChange={(e) => set("percent", e.target.value)}
                  />
                )}
              </Field>
            )}
            {values.kind === "fixed" && (
              <Field id="offer-amount" label={t("editor.amount")} error={error("amount")}>
                {(control) => (
                  <Input
                    {...control}
                    inputMode="decimal"
                    value={values.amount}
                    onChange={(e) => set("amount", e.target.value)}
                  />
                )}
              </Field>
            )}
            <Field
              id="offer-min"
              label={t("editor.minSubtotal")}
              hint={t("editor.minSubtotalHint")}
              error={error("minSubtotal")}
            >
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  value={values.minSubtotal}
                  onChange={(e) => set("minSubtotal", e.target.value)}
                />
              )}
            </Field>
            {values.kind === "percent" && (
              <Field
                id="offer-cap"
                label={t("editor.maxDiscount")}
                hint={t("editor.maxDiscountHint")}
                error={error("maxDiscount")}
              >
                {(control) => (
                  <Input
                    {...control}
                    inputMode="decimal"
                    value={values.maxDiscount}
                    onChange={(e) => set("maxDiscount", e.target.value)}
                  />
                )}
              </Field>
            )}
          </div>
          <label className={checkClass}>
            <input
              type="checkbox"
              className="size-5 accent-brand"
              checked={values.stackable}
              onChange={(e) => set("stackable", e.target.checked)}
            />
            {t("editor.stackable")}
          </label>
          <label className={checkClass}>
            <input
              type="checkbox"
              className="size-5 accent-brand"
              checked={values.isActive}
              onChange={(e) => set("isActive", e.target.checked)}
            />
            {t("editor.isActive")}
          </label>
        </Section>

        <Section title={t("editor.sections.window")}>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field id="offer-starts" label={t("editor.startsAt")} error={error("startsAt")}>
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  value={values.startsAt}
                  onChange={(e) => set("startsAt", e.target.value)}
                />
              )}
            </Field>
            <Field
              id="offer-ends"
              label={t("editor.endsAt")}
              hint={t("editor.endsAtHint")}
              error={error("endsAt")}
            >
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  value={values.endsAt}
                  min={values.startsAt}
                  onChange={(e) => set("endsAt", e.target.value)}
                />
              )}
            </Field>
          </div>
        </Section>

        <Section title={t("editor.sections.scope")}>
          <ScopeBuilder
            targets={values.targets}
            onChange={(targets) => set("targets", targets)}
            catalog={catalog}
            disabled={!canEdit || pending}
            error={error("targets")}
          />
        </Section>

        <Section title={t("editor.sections.redeem")}>
          <div
            className="flex flex-col gap-2"
            role="radiogroup"
            aria-label={t("editor.sections.redeem")}
          >
            <label className={checkClass}>
              <input
                type="radio"
                name="offer-redeem"
                className="size-5 accent-brand"
                checked={values.autoApply}
                onChange={() => set("autoApply", true)}
              />
              {t("editor.auto")}
            </label>
            <label className={checkClass}>
              <input
                type="radio"
                name="offer-redeem"
                className="size-5 accent-brand"
                checked={!values.autoApply}
                onChange={() => set("autoApply", false)}
              />
              {t("editor.coupon")}
            </label>
          </div>
          {!values.autoApply && (
            <div className="grid gap-4 lg:grid-cols-3">
              <Field
                id="offer-code"
                label={t("editor.couponCode")}
                hint={t("editor.couponCodeHint")}
                error={error("couponCode")}
              >
                {(control) => (
                  <Input
                    {...control}
                    autoCapitalize="characters"
                    autoComplete="off"
                    value={values.couponCode}
                    maxLength={32}
                    onChange={(e) => set("couponCode", e.target.value.toUpperCase())}
                  />
                )}
              </Field>
              <Field
                id="offer-max-uses"
                label={t("editor.maxUses")}
                hint={t("editor.limitHint")}
                error={error("maxUses")}
              >
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    value={values.maxUses}
                    onChange={(e) => set("maxUses", e.target.value)}
                  />
                )}
              </Field>
              <Field
                id="offer-per-phone"
                label={t("editor.perPhoneLimit")}
                hint={t("editor.limitHint")}
                error={error("perPhoneLimit")}
              >
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    value={values.perPhoneLimit}
                    onChange={(e) => set("perPhoneLimit", e.target.value)}
                  />
                )}
              </Field>
            </div>
          )}
        </Section>

        <Section title={t("editor.sections.banner")}>
          <label className={checkClass}>
            <input
              type="checkbox"
              className="size-5 accent-brand"
              checked={values.showBanner}
              onChange={(e) => set("showBanner", e.target.checked)}
            />
            {t("editor.showBanner")}
          </label>
          {values.showBanner && (
            <Field id="offer-banner" label={t("editor.bannerText")} error={error("bannerText")}>
              {(control) => (
                <Input
                  {...control}
                  value={values.bannerText}
                  maxLength={120}
                  onChange={(e) => set("bannerText", e.target.value)}
                />
              )}
            </Field>
          )}
          {values.showBanner && badge && previewOffer && (
            <div className="flex flex-col gap-2">
              <p className="text-small text-text-secondary">{t("editor.bannerPreview")}</p>
              <div
                className="pointer-events-none overflow-hidden rounded-xl border border-border"
                inert
              >
                <OfferBar
                  offerId={`admin-preview-${offer?.id ?? "new"}`}
                  badge={badge}
                  title={previewOffer.banner_text ?? previewOffer.title}
                  endsAt={values.endsAt ? fromShopLocal(values.endsAt) : null}
                />
              </div>
            </div>
          )}
        </Section>
      </fieldset>

      {canEdit && (
        <div className="sticky bottom-0 z-10 flex flex-wrap justify-between gap-2 border-t border-border bg-bg-page py-3">
          {offer ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={remove}>
              {t("editor.delete")}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={pending}>
            {pending ? t("editor.saving") : t("editor.save")}
          </Button>
        </div>
      )}
    </form>
  );
}
