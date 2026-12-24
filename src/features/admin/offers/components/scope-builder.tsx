"use client";

import { CircleAlert, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  BROAD_TYPES,
  PRODUCT_KINDS,
  needsRef,
  presetTargets,
  previewScope,
  type ScopeCatalog,
  type ScopePreset,
  type TargetDraft,
  type TargetType,
} from "../scope";

const PRESETS: ScopePreset[] = [
  "everything",
  "allServices",
  "oneService",
  "allProducts",
  "productKind",
  "items",
];
const INCLUDE_TYPES: TargetType[] = [
  ...BROAD_TYPES,
  "service",
  "product_kind",
  "category",
  "product",
  "design",
];
// "Everything" can't be an exception (offer_targets check).
const EXCLUDE_TYPES = INCLUDE_TYPES.filter((type) => type !== "all");

const selectClass =
  "min-h-12 w-full rounded-lg border border-border bg-surface px-3 text-body-lg text-text-primary aria-invalid:border-danger";

type Props = {
  targets: TargetDraft[];
  onChange: (targets: TargetDraft[]) => void;
  catalog: ScopeCatalog;
  disabled?: boolean;
  error?: string;
};

/** The "Applies to" picker (Plan §8.5a): presets, inclusion and exception rows, live preview. */
export function ScopeBuilder({ targets, onChange, catalog, disabled, error }: Props) {
  const t = useTranslations("admin.offers.scope");
  const preview = useMemo(() => previewScope(targets, catalog), [targets, catalog]);
  const categoryName = useMemo(
    () => new Map(catalog.categories.map((category) => [category.id, category.name])),
    [catalog.categories],
  );

  const update = (index: number, next: Partial<TargetDraft>) =>
    onChange(targets.map((target, i) => (i === index ? { ...target, ...next } : target)));
  const remove = (index: number) => onChange(targets.filter((_, i) => i !== index));
  const add = (isExclusion: boolean) =>
    onChange([
      ...targets,
      { type: isExclusion ? "product_kind" : "product", ref: null, isExclusion },
    ]);

  function refOptions(type: TargetType): { value: string; label: string; group?: string }[] {
    switch (type) {
      case "service":
        return catalog.services.map((service) => ({ value: service.slug, label: service.name }));
      case "product_kind":
        return PRODUCT_KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }));
      case "category":
        return catalog.categories.map((category) => ({
          value: category.id,
          label: category.parentId
            ? `${categoryName.get(category.parentId) ?? ""} › ${category.name}`
            : category.name,
        }));
      case "product":
        return catalog.products.map((product) => ({
          value: product.id,
          label: product.isPublished ? product.name : t("draft", { name: product.name }),
          group: categoryName.get(product.categoryId),
        }));
      case "design":
        return catalog.designs.map((design) => ({
          value: design.id,
          label: design.isPublished ? design.title : t("draft", { name: design.title }),
        }));
      default:
        return [];
    }
  }

  function renderOptions(type: TargetType) {
    const options = refOptions(type);
    if (type !== "product") {
      return options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ));
    }
    const groups = new Map<string, typeof options>();
    for (const option of options) {
      const group = option.group ?? "";
      groups.set(group, [...(groups.get(group) ?? []), option]);
    }
    return [...groups].map(([group, items]) => (
      <optgroup key={group} label={group}>
        {items.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </optgroup>
    ));
  }

  function renderRow(target: TargetDraft, index: number) {
    const n = index + 1;
    const types = target.isExclusion ? EXCLUDE_TYPES : INCLUDE_TYPES;
    return (
      <li
        key={index}
        className="grid gap-2 rounded-xl border border-border bg-surface p-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-end"
      >
        <label className="flex flex-col gap-1 text-small text-text-secondary">
          <span className="sr-only">{t("type", { n })}</span>
          <select
            aria-label={t("type", { n })}
            className={selectClass}
            value={target.type}
            disabled={disabled}
            onChange={(event) => {
              const type = event.target.value as TargetType;
              update(index, {
                type,
                ref: needsRef(type) ? (refOptions(type)[0]?.value ?? null) : null,
              });
            }}
          >
            {types.map((type) => (
              <option key={type} value={type}>
                {t(`types.${type}`)}
              </option>
            ))}
          </select>
        </label>
        {needsRef(target.type) ? (
          <select
            aria-label={t("choice", { n })}
            aria-invalid={!target.ref || undefined}
            className={selectClass}
            value={target.ref ?? ""}
            disabled={disabled}
            onChange={(event) => update(index, { ref: event.target.value || null })}
          >
            <option value="">{t("choose")}</option>
            {renderOptions(target.type)}
          </select>
        ) : (
          <span className="hidden sm:block" />
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("remove", { n })}
          disabled={disabled}
          onClick={() => remove(index)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </li>
    );
  }

  const includes = targets
    .map((target, index) => ({ target, index }))
    .filter(({ target }) => !target.isExclusion);
  const excludes = targets
    .map((target, index) => ({ target, index }))
    .filter(({ target }) => target.isExclusion);

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2" disabled={disabled}>
        <legend className="mb-2 text-body-lg font-medium text-text-primary">
          {t("presetsLabel")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset}
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onChange(presetTargets(preset, catalog))}
            >
              {t(`presets.${preset}`)}
            </Button>
          ))}
        </div>
      </fieldset>

      <section className="flex flex-col gap-2" aria-labelledby="scope-include">
        <h3 id="scope-include" className="text-body-lg font-medium text-text-primary">
          {t("include")}
        </h3>
        <ul className="flex flex-col gap-2">
          {includes.map(({ target, index }) => renderRow(target, index))}
        </ul>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="self-start"
          disabled={disabled}
          onClick={() => add(false)}
        >
          <Plus aria-hidden="true" /> {t("addInclude")}
        </Button>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="scope-exclude">
        <h3 id="scope-exclude" className="text-body-lg font-medium text-text-primary">
          {t("exclude")}
        </h3>
        {excludes.length > 0 && (
          <ul className="flex flex-col gap-2">
            {excludes.map(({ target, index }) => renderRow(target, index))}
          </ul>
        )}
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="self-start"
          disabled={disabled}
          onClick={() => add(true)}
        >
          <Plus aria-hidden="true" /> {t("addExclude")}
        </Button>
      </section>

      <div
        role="status"
        aria-live="polite"
        className={
          preview.empty
            ? "flex flex-col gap-1 rounded-xl border border-danger bg-danger-soft p-3 text-body text-text-primary"
            : "flex flex-col gap-1 rounded-xl border border-border bg-surface-alt p-3 text-body text-text-primary"
        }
      >
        <p className="font-medium">
          {t("preview", {
            products: preview.products,
            services: preview.services.length,
            designs: preview.designs,
          })}
        </p>
        {preview.services.length > 0 && (
          <p className="text-small text-text-secondary">
            {t("previewServices", { names: preview.services.join(", ") })}
          </p>
        )}
        {preview.empty && (
          <p className="flex items-start gap-1.5 font-medium text-danger">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t("emptyWarning")}
          </p>
        )}
        <p className="text-small text-text-secondary">{t("reloadNote")}</p>
      </div>
      {error && (
        <p className="flex items-start gap-1.5 text-body font-medium text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
