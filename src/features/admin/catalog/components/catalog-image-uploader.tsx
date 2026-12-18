"use client";

import Image from "next/image";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { BusyOverlay } from "@/components/ui/busy-overlay";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { catalogImageUrl } from "@/lib/storage";
import {
  saveProductImage,
  saveGalleryImage,
  deleteProductImage,
  deleteGalleryImage,
  reorderProductImages,
  reorderGalleryImages,
} from "../actions";

type ImageRow = { id: string; path: string; alt: string; sort: number };

async function compressWebp(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("compress"))), "image/webp", 0.8),
  );
}

export function CatalogImageUploader({
  ownerId,
  kind,
  images,
}: {
  ownerId?: string;
  kind: "product" | "gallery";
  images: ImageRow[];
}) {
  // Non-null while an image operation runs; the screen stays frozen until it clears.
  const [busy, setBusy] = useState<string | null>(null);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    if (!ownerId) {
      toast.error("Save the record before adding images.");
      return;
    }
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy("Uploading image…");
    try {
      const blob = await compressWebp(file);
      const path = `${kind}s/${ownerId}/${crypto.randomUUID()}.webp`;
      const supabase = createClient();
      const { error } = await supabase.storage.from("catalog").upload(path, blob, {
        contentType: "image/webp",
        upsert: false,
      });
      if (error) throw error;
      const result =
        kind === "product"
          ? await saveProductImage({ productId: ownerId, path, alt: file.name })
          : await saveGalleryImage({ designId: ownerId, path, alt: file.name });
      if (!result.ok) throw new Error("save");
      toast.success("Image uploaded.");
    } catch {
      toast.error("Could not upload the image.");
    } finally {
      setBusy(null);
      event.target.value = "";
    }
  }

  async function remove(image: ImageRow) {
    setBusy("Removing image…");
    try {
      const result =
        kind === "product"
          ? await deleteProductImage({ imageId: image.id, path: image.path })
          : await deleteGalleryImage({ imageId: image.id, path: image.path });
      if (result.ok) toast.success("Image removed.");
      else toast.error("Could not remove the image.");
    } catch {
      toast.error("Could not remove the image.");
    } finally {
      setBusy(null);
    }
  }

  async function move(imageId: string, direction: -1 | 1) {
    if (!ownerId) return;
    const ordered = [...images].sort((a, b) => a.sort - b.sort);
    const index = ordered.findIndex((image) => image.id === imageId);
    const target = index + direction;
    if (target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    const ids = ordered.map((image) => image.id);
    setBusy("Saving image order…");
    try {
      const result =
        kind === "product"
          ? await reorderProductImages({ productId: ownerId, imageIds: ids })
          : await reorderGalleryImages({ designId: ownerId, imageIds: ids });
      if (result.ok) toast.success("Image order saved.");
      else toast.error("Could not save the image order.");
    } catch {
      toast.error("Could not save the image order.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <BusyOverlay open={busy !== null} message={busy ?? ""} />
      <label className="flex min-h-11 items-center justify-center rounded-lg border border-dashed border-border bg-surface-alt px-4 text-button text-text-primary">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          disabled={busy !== null || !ownerId}
          onChange={upload}
        />
        {busy === "Uploading image…" ? "Compressing and uploading…" : "Take photo or choose image"}
      </label>
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[...images].sort((a, b) => a.sort - b.sort).map((image, index) => (
            <li key={image.id} className="relative overflow-hidden rounded-xl border border-border bg-surface">
              <div className="relative aspect-square">
                <Image src={catalogImageUrl(image.path)} alt={image.alt} fill sizes="(max-width: 640px) 50vw, 200px" className="object-cover" />
              </div>
              <div className="flex gap-1 p-2">
                <Button type="button" variant="secondary" size="sm" disabled={index === 0} onClick={() => move(image.id, -1)}>Left</Button>
                <Button type="button" variant="secondary" size="sm" disabled={index === images.length - 1} onClick={() => move(image.id, 1)}>Right</Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => remove(image)}>Remove</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
