"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Database } from "@/types/database";
import { deleteCategory, saveCategory } from "../actions";
import { categorySchema } from "../schemas";

type Category = Database["public"]["Tables"]["categories"]["Row"];

export function CategoryManager({
  categories,
  canEdit,
}: {
  categories: Category[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Category | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<z.input<typeof categorySchema>, unknown, z.output<typeof categorySchema>>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      slug: "",
      name: "",
      kind: "stationery",
      parentId: null,
      sort: categories.length,
      isActive: true,
    },
  });

  function choose(category: Category | null) {
    setSelected(category);
    form.reset({
      id: category?.id,
      slug: category?.slug ?? "",
      name: category?.name ?? "",
      kind: category?.kind ?? "stationery",
      parentId: category?.parent_id ?? null,
      sort: category?.sort ?? categories.length,
      isActive: category?.is_active ?? true,
    });
  }

  const submit = (values: z.output<typeof categorySchema>) => {
    if (!canEdit) return;
    startTransition(async () => {
      const result = await saveCategory(values);
      if (!result.ok) toast.error("Could not save the category.");
      else {
        toast.success("Category saved.");
        router.refresh();
        choose(null);
      }
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <ul className="flex flex-col gap-2">
        {categories.map((category) => (
          <li key={category.id}>
            <button
              type="button"
              onClick={() => choose(category)}
              className="flex min-h-14 w-full items-center justify-between rounded-xl border border-border bg-surface px-4 text-left"
            >
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold text-text-primary">{category.name}</span>
                <span className="text-small text-text-secondary">{category.kind} · {category.is_active ? "Active" : "Hidden"}</span>
              </span>
              <span className="text-small tabular-nums text-text-secondary">#{category.sort}</span>
            </button>
          </li>
        ))}
      </ul>
      {canEdit && (
        <form onSubmit={form.handleSubmit(submit)} className="flex h-fit flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-h3">{selected ? "Edit category" : "New category"}</h2>
          <Field id="category-name" label="Name" error={form.formState.errors.name?.message as string}>
            {(control) => <Input {...control} {...form.register("name")} />}
          </Field>
          <Field id="category-slug" label="Slug" error={form.formState.errors.slug?.message as string}>
            {(control) => <Input {...control} {...form.register("slug")} />}
          </Field>
          <Field id="category-sort" label="Sort order">
            {(control) => <Input {...control} {...form.register("sort", { valueAsNumber: true })} type="number" />}
          </Field>
          <Field id="category-kind" label="Kind">
            {(control) => (
              <select {...control} {...form.register("kind")} className="min-h-11 w-full rounded-lg border border-border bg-surface px-3">
                <option value="stationery">Stationery</option>
                <option value="school_book">School book</option>
                <option value="story_book">Story book</option>
                <option value="past_paper">Past paper</option>
              </select>
            )}
          </Field>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" {...form.register("isActive")} className="size-5 accent-brand" />
            Active
          </label>
          <div className="flex gap-2">
            {selected && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (window.confirm("Delete this category?")) {
                    startTransition(async () => {
                      const result = await deleteCategory({ categoryId: selected.id });
                      if (result.ok) {
                        toast.success("Category deleted.");
                        router.refresh();
                        choose(null);
                      } else toast.error("Could not delete the category.");
                    });
                  }
                }}
              >
                Delete
              </Button>
            )}
            {selected && <Button type="button" variant="secondary" onClick={() => choose(null)}>Cancel</Button>}
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save category"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
