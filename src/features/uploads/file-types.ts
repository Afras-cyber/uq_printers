// Upload rules (Plan §6 Storage buckets, §9 validation). Shared by the browser (early
// feedback) and the server (the only check that counts).

export const uploadPurposes = ["print", "slip"] as const;
export type UploadPurpose = (typeof uploadPurposes)[number];

const MB = 1024 * 1024;

type Kind = "pdf" | "png" | "jpg" | "ai" | "psd" | "cdr" | "xlsx" | "xls" | "csv";

/** Extension → file kind. */
const EXTENSIONS: Record<string, Kind> = {
  pdf: "pdf",
  png: "png",
  jpg: "jpg",
  jpeg: "jpg",
  ai: "ai",
  eps: "ai",
  psd: "psd",
  cdr: "cdr",
  xlsx: "xlsx",
  xls: "xls",
  csv: "csv",
};

/** MIME types a browser may report per kind ("" = it reported nothing). */
const MIMES: Record<Kind, string[]> = {
  pdf: ["application/pdf"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  ai: [
    "application/postscript",
    "application/illustrator",
    "application/pdf",
    "application/octet-stream",
    "",
  ],
  psd: ["image/vnd.adobe.photoshop", "application/x-photoshop", "application/octet-stream", ""],
  cdr: [
    "application/vnd.corel-draw",
    "application/x-cdr",
    "image/x-cdr",
    "application/octet-stream",
    "",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
    "",
  ],
  xls: ["application/vnd.ms-excel", "application/octet-stream", ""],
  csv: ["text/csv", "application/vnd.ms-excel", "text/plain", ""],
};

/** MIME type stored with the object (must be in the bucket's allow-list). */
export const STORED_MIME: Record<Kind, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  ai: "application/postscript",
  psd: "image/vnd.adobe.photoshop",
  cdr: "application/vnd.corel-draw",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
};

export const uploadRules: Record<
  UploadPurpose,
  { maxBytes: number; maxFiles: number; kinds: readonly Kind[]; accept: string }
> = {
  // Quote / print files, plus the names list for certificates.
  print: {
    maxBytes: 20 * MB,
    maxFiles: 5,
    kinds: ["pdf", "png", "jpg", "ai", "psd", "cdr", "xlsx", "xls", "csv"],
    accept: ".pdf,.png,.jpg,.jpeg,.ai,.eps,.psd,.cdr,.xlsx,.xls,.csv",
  },
  slip: {
    maxBytes: 10 * MB,
    maxFiles: 1,
    kinds: ["pdf", "png", "jpg"],
    accept: ".pdf,.png,.jpg,.jpeg",
  },
};

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : "";
}

export type FileCheck =
  { ok: true; kind: Kind; ext: string } | { ok: false; reason: "type" | "size" | "empty" };

/** Name, reported MIME and size against the purpose's rules (no content check). */
export function checkFile(
  purpose: UploadPurpose,
  file: { name: string; type: string; size: number },
): FileCheck {
  const ext = extensionOf(file.name);
  const kind = EXTENSIONS[ext] as Kind | undefined;
  const rules = uploadRules[purpose];
  if (!kind || !rules.kinds.includes(kind) || !MIMES[kind].includes(file.type)) {
    return { ok: false, reason: "type" };
  }
  if (file.size <= 0) return { ok: false, reason: "empty" };
  if (file.size > rules.maxBytes) return { ok: false, reason: "size" };
  return { ok: true, kind, ext: ext === "jpeg" ? "jpg" : ext };
}

/** Kind for a stored object path such as `print/<uuid>.pdf`. */
export function kindOfPath(path: string): Kind | undefined {
  return EXTENSIONS[extensionOf(path)];
}

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const startsWith = (bytes: Uint8Array, sig: number[], offset = 0) =>
  sig.every((b, i) => bytes[offset + i] === b);

const PDF = ascii("%PDF-");
const ZIP = [0x50, 0x4b, 0x03, 0x04];

/**
 * True when the first bytes match the declared kind (Plan §7 "Malicious uploads"). Pass at least
 * the first 16 bytes; CSV needs the first few KB.
 */
export function matchesMagicBytes(kind: Kind, bytes: Uint8Array): boolean {
  switch (kind) {
    case "pdf":
      return startsWith(bytes, PDF);
    case "png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "ai":
      // Illustrator saves PDF-compatible files; older ones and EPS are PostScript.
      return (
        startsWith(bytes, PDF) ||
        startsWith(bytes, ascii("%!PS")) ||
        startsWith(bytes, [0xc5, 0xd0, 0xd3, 0xc6])
      );
    case "psd":
      return startsWith(bytes, ascii("8BPS"));
    case "cdr":
      // CorelDRAW X3 and older: RIFF....CDR; X4 and newer: a ZIP container.
      return (
        (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("CDR"), 8)) ||
        startsWith(bytes, ZIP)
      );
    case "xlsx":
      return startsWith(bytes, ZIP);
    case "xls":
      return startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    case "csv":
      return isPlainText(bytes);
  }
}

// Text with no NUL bytes that decodes as UTF-8 (a truncated last character is fine).
function isPlainText(bytes: Uint8Array): boolean {
  if (bytes.length === 0 || bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, trimPartialUtf8(bytes)));
    return true;
  } catch {
    return false;
  }
}

function trimPartialUtf8(bytes: Uint8Array): number {
  // Drop up to 3 trailing bytes that may be the start of a character cut by the range read.
  const end = bytes.length;
  for (let i = 1; i <= 3 && end - i >= 0; i++) {
    const b = bytes[end - i];
    if ((b & 0xc0) === 0xc0) return end - i; // lead byte of a cut-off sequence
    if ((b & 0x80) === 0) break; // ASCII: nothing cut
  }
  return end;
}

/** Object path in the `incoming` bucket: `<purpose>/<uuid>.<ext>`; it doubles as the file id. */
export const UPLOAD_PATH =
  /^(print|slip)\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|png|jpg|ai|eps|psd|cdr|xlsx|xls|csv)$/;

export function purposeOfPath(path: string): UploadPurpose {
  return path.split("/")[0] as UploadPurpose;
}
