import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  kindOfPath,
  matchesMagicBytes,
  purposeOfPath,
  STORED_MIME,
  UPLOAD_PATH,
  uploadRules,
} from "./file-types";

export const INCOMING_BUCKET = "incoming";
export const ORDERS_BUCKET = "orders";
// Enough for every signature, and for a fair look at the start of a CSV.
const SNIFF_BYTES = 4096;

export type InspectedUpload = { path: string; size: number; mime: string };

/**
 * Checks an uploaded `incoming` object: it exists, fits its purpose's size limit and its first
 * bytes match its extension. A file that fails is deleted. Returns null when it is missing or
 * was rejected. Never trust the browser's word for any of this (Plan §7).
 */
export async function inspectUpload(path: string): Promise<InspectedUpload | null> {
  const kind = kindOfPath(path);
  if (!UPLOAD_PATH.test(path) || !kind) return null;
  const bucket = createAdminClient().storage.from(INCOMING_BUCKET);

  // exists() is false only for a missing key; other failures throw.
  if (!(await bucket.exists(path)).data) return null;
  const info = await bucket.info(path);
  if (info.error) throw info.error;
  const size = info.data.size ?? info.data.metadata?.size ?? 0;

  let valid = size > 0 && size <= uploadRules[purposeOfPath(path)].maxBytes;
  if (valid) {
    const signed = await bucket.createSignedUrl(path, 60);
    if (signed.error) throw signed.error;
    const res = await fetch(signed.data.signedUrl, {
      headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`upload sniff ${res.status}`);
    valid = matchesMagicBytes(kind, new Uint8Array(await res.arrayBuffer()));
  }

  if (!valid) {
    await bucket.remove([path]);
    return null;
  }
  return { path, size, mime: STORED_MIME[kind] };
}

type AttachFile = { fileId: string; originalName?: string };

/**
 * Plan §8.10 step 3: after the order exists, re-checks each upload, moves it to
 * `orders/{orderId}/…` and records it in `order_files`. Returns the new `order_files` ids;
 * missing or rejected files are skipped (the RPC already verified the ids exist).
 */
export async function attachUploads(
  orderId: string,
  kind: "design" | "slip",
  files: AttachFile[],
): Promise<string[]> {
  const supabase = createAdminClient();
  const attached: string[] = [];
  for (const file of files) {
    const upload = await inspectUpload(file.fileId);
    if (!upload) continue;
    const target = `${orderId}/${file.fileId.split("/")[1]}`;
    const moved = await supabase.storage
      .from(INCOMING_BUCKET)
      .move(file.fileId, target, { destinationBucket: ORDERS_BUCKET });
    if (moved.error) throw moved.error;
    const { data, error } = await supabase
      .from("order_files")
      .insert({
        order_id: orderId,
        path: target,
        kind,
        original_name: file.originalName?.slice(0, 200) || null,
        mime: upload.mime,
        size: upload.size,
      })
      .select("id")
      .single();
    if (error) throw error;
    attached.push(data.id);
  }
  return attached;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deletes `incoming` uploads older than 24 hours that were never attached (Plan §8.10 step 4). */
export async function deleteStaleUploads(now = new Date()): Promise<number> {
  const bucket = createAdminClient().storage.from(INCOMING_BUCKET);
  const cutoff = now.getTime() - DAY_MS;
  let deleted = 0;
  for (const folder of Object.keys(uploadRules)) {
    // Oldest first, so a page with nothing stale means the rest are newer too.
    for (;;) {
      const { data, error } = await bucket.list(folder, {
        limit: 100,
        sortBy: { column: "created_at", order: "asc" },
      });
      if (error) throw error;
      const stale = data
        .filter((o) => o.id && o.created_at && Date.parse(o.created_at) < cutoff)
        .map((o) => `${folder}/${o.name}`);
      if (stale.length === 0) break;
      const removed = await bucket.remove(stale);
      if (removed.error) throw removed.error;
      deleted += stale.length;
      if (stale.length < data.length) break;
    }
  }
  return deleted;
}
