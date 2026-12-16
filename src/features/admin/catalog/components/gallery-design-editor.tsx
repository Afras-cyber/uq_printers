"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Database } from "@/types/database";
import { deleteGalleryDesign, saveGalleryDesign } from "../actions";
import { galleryDesignSchema } from "../schemas";

type Design = Database["public"]["Tables"]["gallery_designs"]["Row"] & {
  design_images?: Array<{ id: string; path: string; alt: string; sort: number }>;
};

export function GalleryDesignEditor({
  design,
  services,
  canEdit,
}: {
  design: Design | null;
  services: Array<{ slug: string; name: string }>;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<z.input<typeof galleryDesignSchema>, unknown, z.output<typeof galleryDesignSchema>>({
    resolver: zodResolver(galleryDesignSchema),
    defaultValues: {
      id: design?.id,
      slug: design?.slug ?? "",
      title: design?.title ?? "",
      description: design?.description ?? "",
      serviceSlug: design?.service_slug ?? services[0]?.slug ?? "",
      sizes: design?.sizes ?? [],
      papers: design?.papers ?? [],
      finishes: design?.finishes ?? [],
      languages: design?.languages ?? [],
      colours: design?.colours ?? [],
      occasions: design?.occasions ?? [],
      pinned: design?.pinned ?? false,
      isPublished: design?.is_published ?? false,
    },
  });

  const submit = (values: z.output<typeof galleryDesignSchema>) => {
    if (!canEdit) return;
    startTransition(async () => {
      const result = await saveGalleryDesign(values);
      if (!result.ok) toast.error("Could not save the design.");
      else {
        toast.success("Design saved.");
        router.push(`/admin/gallery/${result.data.id}`);
        router.refresh();
      }
    });
  };

  const arrayField = (name: "sizes" | "papers" | "finishes" | "languages" | "colours" | "occasions", label: string) => (
    <Field id={`design-${name}`} label={label}>
      {(control) => (
        <Input
          {...control}
          value={undefined}
          onChange={(event) =>
            form.setValue(
              name,
              event.target.value.split(",").map((item) => item.trim()).filter(Boolean),
              { shouldDirty: true },
            )
          }
          defaultValue={form.getValues(name).join(", ")}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={form.handleSubmit(submit)} className="grid gap-4 lg:grid-cols-2">
      <fieldset disabled={!canEdit} className="contents">
        <Field id="design-title" label="Title" error={form.formState.errors.title?.message as string}>
          {(control) => <Input {...control} {...form.register("title")} />}
        </Field>
        <Field id="design-slug" label="Slug" error={form.formState.errors.slug?.message as string}>
          {(control) => <Input {...control} {...form.register("slug")} />}
        </Field>
        <Field id="design-service" label="Service">
          {(control) => (
            <select {...control} {...form.register("serviceSlug")} className="min-h-11 w-full rounded-lg border border-border bg-surface px-3">
              {services.map((service) => <option key={service.slug} value={service.slug}>{service.name}</option>)}
            </select>
          )}
        </Field>
        <Field id="design-description" label="Description" className="lg:col-span-2">
          {(control) => <textarea {...control} {...form.register("description")} rows={4} className="w-full rounded-lg border border-border bg-surface px-3 py-2" />}
        </Field>
        {arrayField("sizes", "Sizes (comma separated)")}
        {arrayField("papers", "Papers (comma separated)")}
        {arrayField("finishes", "Finishes (comma separated)")}
        {arrayField("languages", "Languages (comma separated)")}
        {arrayField("colours", "Colours (comma separated)")}
        {arrayField("occasions", "Occasions (comma separated)")}
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface px-3">
          <input type="checkbox" {...form.register("pinned")} className="size-5 accent-brand" />
          Pin to Trending
        </label>
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface px-3">
          <input type="checkbox" {...form.register("isPublished")} className="size-5 accent-brand" />
          Published
        </label>
      </fieldset>
      {canEdit && (
        <div className="sticky bottom-0 flex justify-between border-t border-border bg-bg-page py-3 lg:col-span-2">
          {design && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (window.confirm("Delete this design?")) {
                  startTransition(async () => {
                    const result = await deleteGalleryDesign({ designId: design.id });
                    if (result.ok) {
                      toast.success("Design deleted.");
                      router.push("/admin/gallery");
                    } else toast.error("Could not delete the design.");
                  });
                }
              }}
            >
              Delete
            </Button>
          )}
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save design"}</Button>
        </div>
      )}
    </form>
  );
}
