import { z } from "zod";
import type { GallerySort } from "./gallery-params";

/** Keyset position: the sort value and id of the last design on the previous page. */
export type GalleryCursor = { v: number | string; id: string };

const numberCursor = z.object({ v: z.number().finite(), id: z.uuid() });
const dateCursor = z.object({ v: z.iso.datetime({ offset: true }), id: z.uuid() });

export function encodeCursor(cursor: GalleryCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

/**
 * Parses an untrusted cursor. Values end up inside a PostgREST `or=()` filter, so only a
 * finite number (score / views) or an ISO timestamp (newest) and a uuid are accepted.
 */
export function decodeCursor(raw: string | null, sort: GallerySort): GalleryCursor | null {
  if (!raw || raw.length > 200) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const parsed = (sort === "newest" ? dateCursor : numberCursor).safeParse(value);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
