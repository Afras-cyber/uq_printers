"use client";

import { Bookmark, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useStoredString } from "@/lib/use-stored-string";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersToSearch,
  FULFILMENTS,
  ORDER_KINDS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PLACED_RANGES,
  PRESETS,
  presetFilters,
  sameFilters,
  SORTS,
  type OrderFilters,
} from "../filters";

const SAVED_KEY = "up-admin-orders-views";
type SavedView = { name: string; search: string };

function parseSaved(raw: string | null): SavedView[] {
  try {
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value)
      ? value.filter(
          (v): v is SavedView =>
            typeof v?.name === "string" && typeof v?.search === "string" && v.name.length <= 40,
        )
      : [];
  } catch {
    return [];
  }
}

const desktopQuery = "(min-width: 768px)";
function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(desktopQuery);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  );
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/**
 * Search, saved filters and the filter sheet (bottom sheet on phones, right drawer from
 * 768 px). Everything lives in the URL, so the back button restores the view (Plan §11.6).
 */
export function OrderFiltersBar({ filters }: { filters: OrderFilters }) {
  const t = useTranslations("admin.orders");
  const ts = useTranslations("tracking.status");
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const id = useId();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const [viewName, setViewName] = useState("");
  const [rawSaved, setRawSaved] = useStoredString(SAVED_KEY);
  const saved = useMemo(() => parseSaved(rawSaved), [rawSaved]);

  const go = (next: OrderFilters) => router.push(`/admin/orders${filtersToSearch(next)}`);
  const count = activeFilterCount(filters);
  const isAll = sameFilters({ ...filters, q: "" }, EMPTY_FILTERS);

  function group<T extends string>(
    name: "status" | "kind" | "fulfilment" | "payment",
    options: readonly T[],
    label: (value: T) => string,
  ) {
    const selected = draft[name] as T[];
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-body-lg font-semibold">{t(`filters.${name}`)}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Chip
              key={option}
              selected={selected.includes(option)}
              onClick={() => setDraft((d) => ({ ...d, [name]: toggle(d[name] as T[], option) }))}
            >
              {label(option)}
            </Chip>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        aria-label={t("search.label")}
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const q = new FormData(event.currentTarget).get("q");
          go({ ...filters, q: typeof q === "string" ? q.trim() : "", limit: EMPTY_FILTERS.limit });
        }}
      >
        <label htmlFor={`${id}-q`} className="sr-only">
          {t("search.label")}
        </label>
        <Input
          id={`${id}-q`}
          key={filters.q}
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder={t("search.placeholder")}
          icon={<Search />}
          className="flex-1"
          autoComplete="off"
        />
        <Button type="submit" variant="secondary" className="hidden sm:inline-flex">
          {t("search.submit")}
        </Button>
        <Button
          type="button"
          variant={count ? "primary" : "secondary"}
          onClick={() => {
            setDraft(filters);
            setSheetOpen(true);
          }}
        >
          <SlidersHorizontal aria-hidden="true" />
          {count ? t("filters.buttonCount", { count }) : t("filters.button")}
        </Button>
      </form>

      <div
        role="group"
        aria-label={t("presets.label")}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0"
      >
        <Chip selected={isAll} onClick={() => go({ ...EMPTY_FILTERS, sort: filters.sort })}>
          {t("presets.all")}
        </Chip>
        {PRESETS.map((preset) => {
          const value = presetFilters(preset.key);
          return (
            <Chip
              key={preset.key}
              selected={sameFilters({ ...filters, q: "", sort: "newest" }, value)}
              onClick={() => go(value)}
            >
              {t(`presets.${preset.key}`)}
            </Chip>
          );
        })}
        {saved.map((view) => (
          <span key={view.name} className="inline-flex shrink-0 items-center">
            <Chip
              selected={filtersToSearch({ ...filters, limit: EMPTY_FILTERS.limit }) === view.search}
              onClick={() => router.push(`/admin/orders${view.search}`)}
              className="rounded-r-none pr-3"
            >
              <Bookmark aria-hidden="true" />
              {view.name}
            </Chip>
            <button
              type="button"
              aria-label={t("saved.remove", { name: view.name })}
              onClick={() => setRawSaved(JSON.stringify(saved.filter((v) => v.name !== view.name)))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-full border border-l-0 border-border bg-surface text-text-secondary hover:bg-surface-alt"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </span>
        ))}
        {!isAll && (
          <Chip onClick={() => setSaveOpen(true)}>
            <Bookmark aria-hidden="true" />
            {t("saved.save")}
          </Chip>
        )}
      </div>

      <Sheet
        side={isDesktop ? "right" : "bottom"}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={t("filters.title")}
        footer={
          <>
            <Button
              variant="secondary"
              block
              onClick={() => setDraft({ ...EMPTY_FILTERS, q: filters.q })}
            >
              {t("filters.clear")}
            </Button>
            <Button
              block
              onClick={() => {
                setSheetOpen(false);
                go({ ...draft, limit: EMPTY_FILTERS.limit });
              }}
            >
              {t("filters.apply")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {group("status", ORDER_STATUSES, (s) => ts(s))}
          {group("kind", ORDER_KINDS, (k) => t(`kind.${k}`))}
          {group("fulfilment", FULFILMENTS, (f) => t(`fulfilment.${f}`))}
          {group("payment", PAYMENT_METHODS, (p) => t(`method.${p}`))}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-body-lg font-semibold">{t("filters.placed")}</legend>
            <div className="flex flex-wrap gap-2">
              {[null, ...PLACED_RANGES].map((range) => (
                <Chip
                  key={range ?? "any"}
                  selected={draft.placed === range}
                  onClick={() => setDraft((d) => ({ ...d, placed: range }))}
                >
                  {t(`placed.${range ?? "any"}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-body-lg font-semibold">{t("filters.sort")}</legend>
            <div className="flex flex-wrap gap-2">
              {SORTS.map((sort) => (
                <Chip
                  key={sort}
                  selected={draft.sort === sort}
                  onClick={() => setDraft((d) => ({ ...d, sort }))}
                >
                  {t(`sort.${sort}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
        </div>
      </Sheet>

      <Dialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title={t("saved.title")}
        description={t("saved.description")}
        footer={
          <Button type="submit" form={`${id}-save`} block disabled={!viewName.trim()}>
            {t("saved.confirm")}
          </Button>
        }
      >
        <form
          id={`${id}-save`}
          onSubmit={(event) => {
            event.preventDefault();
            const name = viewName.trim().slice(0, 40);
            if (!name) return;
            const search = filtersToSearch({ ...filters, limit: EMPTY_FILTERS.limit });
            setRawSaved(
              JSON.stringify([...saved.filter((v) => v.name !== name), { name, search }]),
            );
            setSaveOpen(false);
            setViewName("");
            toast.success(t("saved.saved"));
          }}
        >
          <Field id={`${id}-view-name`} label={t("saved.name")}>
            {(control) => (
              <Input
                {...control}
                maxLength={40}
                value={viewName}
                placeholder={t("saved.namePlaceholder")}
                onChange={(e) => setViewName(e.target.value)}
              />
            )}
          </Field>
        </form>
      </Dialog>
    </div>
  );
}
