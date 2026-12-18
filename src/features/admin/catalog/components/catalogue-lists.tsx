"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";
import { useMemo, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { ResponsiveList, type ListColumn } from "@/components/admin/responsive-list";
import { BusyOverlay } from "@/components/ui/busy-overlay";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";
import type { Database } from "@/types/database";
import { adjustStock, bulkPrice, importProducts } from "../actions";
import { csvDownload } from "../csv";
import { ALL_TAB, buildProductTabs, productsInTab, resolveTab, type ProductTab } from "../product-tabs";

type Product = Database["public"]["Tables"]["products"]["Row"] & {
  category: { id: string; name: string; slug: string } | null;
};
type Design = Database["public"]["Tables"]["gallery_designs"]["Row"];

const tabId = (key: string) => `product-tab-${key}`;
const PANEL_ID = "product-tab-panel";

function CategoryTabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: ProductTab[];
  active: string;
  onSelect: (key: string) => void;
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>());

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.key === active);
    const next =
      event.key === "ArrowRight" ? (index + 1) % tabs.length
      : event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length
      : event.key === "Home" ? 0
      : event.key === "End" ? tabs.length - 1
      : -1;
    if (next < 0) return;
    event.preventDefault();
    const key = tabs[next].key;
    onSelect(key);
    refs.current.get(key)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Product categories"
      onKeyDown={onKeyDown}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0"
    >
      {tabs.map((tab) => {
        const selected = tab.key === active;
        return (
          <button
            key={tab.key}
            ref={(node) => {
              if (node) refs.current.set(tab.key, node);
              else refs.current.delete(tab.key);
            }}
            id={tabId(tab.key)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={PANEL_ID}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(tab.key)}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-button transition-colors",
              selected
                ? "border-brand bg-brand text-on-brand"
                : "border-border bg-surface text-text-primary hover:bg-surface-alt",
            )}
          >
            {tab.label}
            <span
              className={cn(
                "rounded-full px-2 text-small",
                selected ? "bg-on-brand/20" : "bg-surface-alt text-text-secondary",
              )}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ProductList({
  products,
  canEdit,
}: {
  products: Product[];
  canEdit: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [percent, setPercent] = useState("");
  const [reason, setReason] = useState("");
  const [quantity, setQuantity] = useState("");
  const [stockId, setStockId] = useState("");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyMessage, setBusyMessage] = useState("");
  const [tabParam, setTabParam] = useQueryState(
    "category",
    parseAsString.withOptions({ shallow: true, history: "replace", scroll: false }),
  );

  const tabs = useMemo(() => buildProductTabs(products), [products]);
  const activeTab = resolveTab(tabs, tabParam);
  const activeLabel = tabs.find((tab) => tab.key === activeTab)?.label ?? "All";

  const rows = productsInTab(products, activeTab).filter((product) =>
    `${product.name} ${product.slug} ${product.category?.name ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  function selectTab(key: string) {
    // A bulk change must never touch rows hidden in another tab.
    setSelected([]);
    setStockId("");
    void setTabParam(key === ALL_TAB ? null : key);
  }

  // Runs a mutation with the screen frozen until it (and the list refresh) finish.
  function runFrozen(message: string, task: () => Promise<boolean>) {
    setBusyMessage(message);
    startTransition(async () => {
      if (await task()) router.refresh();
    });
  }

  function runBulk() {
    const value = Number(percent);
    if (!selected.length || !Number.isFinite(value)) return;
    runFrozen("Updating prices…", async () => {
      const result = await bulkPrice({ productIds: selected, percent: value });
      if (!result.ok) {
        toast.error("Could not update prices.");
        return false;
      }
      toast.success("Prices updated.");
      setSelected([]);
      return true;
    });
  }

  function runStock() {
    if (!stockId) return;
    runFrozen("Adjusting stock…", async () => {
      const result = await adjustStock({
        productId: stockId,
        quantity: Number(quantity),
        reason,
      });
      if (!result.ok) {
        toast.error("Could not adjust stock.");
        return false;
      }
      toast.success("Stock adjusted.");
      setStockId("");
      setQuantity("");
      setReason("");
      return true;
    });
  }

  function exportCsv() {
    const exported = csvDownload(
      "products",
      ["slug", "name", "kind", "category_slug", "price_cents", "stock_qty", "is_published"],
      rows.map((product) => [
        product.slug,
        product.name,
        product.kind,
        product.category?.slug ?? "",
        product.price_cents,
        product.stock_qty ?? "",
        product.is_published,
      ]),
    );
    const url = URL.createObjectURL(new Blob([exported.download], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = exported.name;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importCsv(file: File) {
    const text = await file.text();
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) return;
    const split = (line: string) => {
      const cells: string[] = [];
      let value = "";
      let quoted = false;
      for (let index = 0; index < line.length; index += 1) {
        const char = line[index];
        if (char === '"' && line[index + 1] === '"') {
          value += '"';
          index += 1;
        } else if (char === '"') {
          quoted = !quoted;
        } else if (char === "," && !quoted) {
          cells.push(value);
          value = "";
        } else {
          value += char;
        }
      }
      cells.push(value);
      return cells;
    };
    const header = split(lines[0]).map((cell) => cell.trim());
    const required = ["slug", "name", "kind", "category_slug", "price_cents"];
    if (!required.every((name) => header.includes(name))) {
      toast.error("CSV headers do not match the product template.");
      return;
    }
    const index = Object.fromEntries(header.map((name, position) => [name, position]));
    const rows = lines.slice(1).slice(0, 1000).map((line) => {
      const cells = split(line);
      const stock = cells[index.stock_qty]?.trim();
      return {
        slug: cells[index.slug]?.trim() ?? "",
        name: cells[index.name]?.trim() ?? "",
        kind: (cells[index.kind]?.trim() ?? "stationery") as "stationery" | "school_book" | "story_book" | "past_paper",
        categorySlug: cells[index.category_slug]?.trim() ?? "",
        priceCents: Number(cells[index.price_cents] ?? 0),
        stockQty: stock ? Number(stock) : null,
        isPublished: (cells[index.is_published]?.trim().toLowerCase() ?? "false") === "true",
      };
    });
    runFrozen("Importing products…", async () => {
      const result = await importProducts({ rows });
      if (!result.ok) {
        toast.error("Could not import the CSV.");
        return false;
      }
      toast.success(`${result.data.count} products imported.`);
      return true;
    });
  }

  const columns = useMemo<ListColumn<Product>[]>(
    () => [
      { id: "name", header: "Product", cell: ({ row }) => <Link className="font-semibold" href={`/admin/products/${row.original.id}`}>{row.original.name}</Link> },
      { id: "category", header: "Category", cell: ({ row }) => row.original.category?.name ?? "—" },
      { id: "price", header: "Price", cell: ({ row }) => formatLKR(row.original.price_cents) },
      { id: "stock", header: "Stock", cell: ({ row }) => row.original.stock_qty == null ? "Unlimited" : String(row.original.stock_qty) },
      { id: "state", header: "State", cell: ({ row }) => row.original.is_published ? "Published" : "Draft" },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4">
      <BusyOverlay open={pending} message={busyMessage} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={activeTab === ALL_TAB ? "Search products" : `Search in ${activeLabel}`}
          aria-label="Search products"
          className="min-h-11 flex-1 rounded-lg border border-border bg-surface px-3"
        />
        <Button type="button" variant="secondary" onClick={exportCsv}>Export CSV</Button>
        {canEdit && (
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface px-4 text-button">
            Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importCsv(file);
                event.target.value = "";
              }}
            />
          </label>
        )}
        <Link href="/admin/products/new" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 text-button text-on-brand">New product</Link>
      </div>
      {canEdit && (
        <div className="grid gap-2 rounded-2xl border border-border bg-surface p-3 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-small">
            Bulk price change %
            <input value={percent} onChange={(event) => setPercent(event.target.value)} type="number" className="min-h-11 rounded-lg border border-border bg-surface px-3" />
          </label>
          <Button type="button" variant="secondary" disabled={!selected.length || pending} onClick={runBulk}>Apply to {selected.length} selected</Button>
          <label className="flex flex-col gap-1 text-small">
            Stock reason
            <input value={reason} onChange={(event) => setReason(event.target.value)} className="min-h-11 rounded-lg border border-border bg-surface px-3" />
          </label>
          {stockId && (
            <>
              <input value={quantity} onChange={(event) => setQuantity(event.target.value)} type="number" placeholder="Stock delta" className="min-h-11 rounded-lg border border-border bg-surface px-3" />
              <Button type="button" onClick={runStock} disabled={!quantity || reason.length < 3 || pending}>Apply stock</Button>
              <Button type="button" variant="secondary" onClick={() => setStockId("")}>Cancel</Button>
            </>
          )}
        </div>
      )}
      <CategoryTabs tabs={tabs} active={activeTab} onSelect={selectTab} />
      {canEdit && selected.length > 0 && (
        <div className="text-small text-text-secondary">{selected.length} selected</div>
      )}
      <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(activeTab)} className="flex flex-col">
      {rows.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-text-secondary">
          {query ? "No products match your search in this category." : "No products in this category."}
        </p>
      )}
      <ul className="md:hidden">
        {rows.map((product) => (
          <li key={product.id} className="mb-3 flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
            {canEdit && <input type="checkbox" checked={selected.includes(product.id)} onChange={(event) => setSelected((items) => event.target.checked ? [...items, product.id] : items.filter((id) => id !== product.id))} className="size-5 accent-brand" />}
            <div className="min-w-0 flex-1">
              <Link href={`/admin/products/${product.id}`} className="block font-semibold">{product.name}</Link>
              <span className="text-small text-text-secondary">{formatLKR(product.price_cents)} · {product.stock_qty == null ? "Unlimited" : `${product.stock_qty} left`}</span>
            </div>
            {canEdit && <Button type="button" size="sm" variant="secondary" onClick={() => setStockId(product.id)}>Stock</Button>}
          </li>
        ))}
      </ul>
      <div className={cn("hidden", rows.length > 0 && "md:block")}>
        <ResponsiveList
          rows={rows}
          getKey={(row) => row.id}
          renderCard={() => null}
          columns={columns}
          rowHref={(row) => `/admin/products/${row.id}`}
          caption="Products"
          storageKey="admin-products-columns"
          chooserLabel="Columns"
          chooserTitle="Choose columns"
        />
      </div>
      </div>
    </div>
  );
}

export function GalleryList({
  designs,
  canEdit,
}: {
  designs: Design[];
  canEdit: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {canEdit && (
        <Link href="/admin/gallery/new" className="inline-flex min-h-11 items-center justify-center self-end rounded-lg bg-brand px-4 text-button text-on-brand">
          New design
        </Link>
      )}
      {designs.map((design) => (
        <Link key={design.id} href={`/admin/gallery/${design.id}`} className="flex min-h-16 items-center justify-between rounded-2xl border border-border bg-surface p-4">
          <span className="min-w-0">
            <span className="block font-semibold text-text-primary">{design.title}</span>
            <span className="text-small text-text-secondary">{design.view_count} views · {design.quote_count} quotes · {design.pinned ? "Pinned" : "Not pinned"}</span>
          </span>
          <span className="text-small text-text-secondary">{design.is_published ? "Published" : "Draft"}</span>
        </Link>
      ))}
    </div>
  );
}
