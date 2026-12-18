"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { BusyOverlay } from "@/components/ui/busy-overlay";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Database } from "@/types/database";
import { deleteProduct, saveProduct } from "../actions";
import { productSchema } from "../schemas";

type Category = Database["public"]["Tables"]["categories"]["Row"];
type Product = Database["public"]["Tables"]["products"]["Row"] & {
  product_images?: Array<{ id: string; path: string; alt: string; sort: number }>;
};

export function ProductEditor({
  product,
  categories,
  canEdit,
}: {
  product: Product | null;
  categories: Category[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyMessage, setBusyMessage] = useState("Saving product…");
  const form = useForm<z.input<typeof productSchema>, unknown, z.output<typeof productSchema>>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      id: product?.id,
      slug: product?.slug ?? "",
      name: product?.name ?? "",
      description: product?.description ?? "",
      categoryId: product?.category_id ?? categories[0]?.id ?? "",
      kind: product?.kind ?? "stationery",
      priceRupees: product ? product.price_cents / 100 : 0,
      compareAtRupees: product?.compare_at_cents == null ? null : product.compare_at_cents / 100,
      stockQty: product?.stock_qty ?? null,
      lowStockAt: product?.low_stock_at ?? null,
      isPublished: product?.is_published ?? false,
      grade: product?.grade ?? "",
      medium: product?.medium ?? "",
      subject: product?.subject ?? "",
      year: product?.year ?? null,
    },
  });

  const submit = (values: z.output<typeof productSchema>) => {
    if (!canEdit) return;
    setBusyMessage("Saving product…");
    startTransition(async () => {
      const result = await saveProduct(values);
      if (!result.ok) {
        toast.error("Could not save the product.");
        return;
      }
      toast.success("Product saved.");
      router.push(`/admin/products/${result.data.id}`);
      router.refresh();
    });
  };

  return (
    <form onSubmit={form.handleSubmit(submit)} className="grid gap-4 lg:grid-cols-2">
      <BusyOverlay open={pending} message={busyMessage} />
      <fieldset disabled={!canEdit} className="contents">
        <Field id="product-name" label="Name" error={form.formState.errors.name?.message as string}>
          {(control) => <Input {...control} {...form.register("name")} />}
        </Field>
        <Field id="product-slug" label="Slug" error={form.formState.errors.slug?.message as string}>
          {(control) => <Input {...control} {...form.register("slug")} />}
        </Field>
        <Field id="product-category" label="Category">
          {(control) => (
            <select {...control} {...form.register("categoryId")} className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-body">
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          )}
        </Field>
        <Field id="product-kind" label="Kind">
          {(control) => (
            <select {...control} {...form.register("kind")} className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-body">
              <option value="stationery">Stationery</option>
              <option value="school_book">School book</option>
              <option value="story_book">Story book</option>
              <option value="past_paper">Past paper</option>
            </select>
          )}
        </Field>
        <Field id="product-price" label="Selling price (Rs.)">
          {(control) => <Input {...control} {...form.register("priceRupees", { valueAsNumber: true })} type="number" min="0" step="0.01" />}
        </Field>
        <Field id="product-compare" label="Compare-at price (Rs.)">
          {(control) => <Input {...control} {...form.register("compareAtRupees", { valueAsNumber: true })} type="number" min="0" step="0.01" />}
        </Field>
        <Field id="product-stock" label="Stock quantity (blank = unlimited)">
          {(control) => <Input {...control} {...form.register("stockQty", { setValueAs: (value) => value === "" ? null : Number(value) })} type="number" min="0" />}
        </Field>
        <Field id="product-low-stock" label="Low-stock alert level">
          {(control) => <Input {...control} {...form.register("lowStockAt", { setValueAs: (value) => value === "" ? null : Number(value) })} type="number" min="0" />}
        </Field>
        <Field id="product-description" label="Description" className="lg:col-span-2">
          {(control) => (
            <textarea {...control} {...form.register("description")} rows={5} className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-body" />
          )}
        </Field>
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface px-3 text-body">
          <input type="checkbox" {...form.register("isPublished")} className="size-5 accent-brand" />
          Published
        </label>
      </fieldset>
      {canEdit && (
        <div className="sticky bottom-0 flex justify-between border-t border-border bg-bg-page py-3 lg:col-span-2">
          {product && (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                if (window.confirm("Delete this product?")) {
                  setBusyMessage("Deleting product…");
                  startTransition(async () => {
                    const result = await deleteProduct({ productId: product.id });
                    if (result.ok) {
                      toast.success("Product deleted.");
                      router.push("/admin/products");
                    } else toast.error("Could not delete the product.");
                  });
                }
              }}
            >
              Delete
            </Button>
          )}
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save product"}</Button>
        </div>
      )}
    </form>
  );
}
