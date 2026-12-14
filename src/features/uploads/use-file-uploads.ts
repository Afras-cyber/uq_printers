"use client";

import { useCallback, useRef, useState } from "react";
import { createUploadUrl, verifyUpload } from "./actions";
import { checkFile, uploadRules, type UploadPurpose } from "./file-types";

export type UploadItem = {
  key: string;
  name: string;
  size: number;
  status: "uploading" | "verifying" | "done" | "error";
  /** 0–100 while uploading. */
  progress: number;
  /** Set once uploaded and checked; send it with the form. */
  fileId?: string;
  /** i18n key under `uploads.errors`. */
  error?: "type" | "size" | "empty" | "content" | "network" | "tooMany" | "rate_limited";
};

/** PUT to the signed URL with progress (fetch has no upload progress). */
function putWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress: (p: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`));
    xhr.onerror = () => reject(new Error("upload network"));
    xhr.send(file);
  });
}

const errorFromField = (fieldErrors?: Record<string, string[]>): UploadItem["error"] => {
  const key = fieldErrors?.file?.[0]?.replace("uploads.errors.", "");
  return key === "type" || key === "size" || key === "empty" || key === "content" ? key : "network";
};

/**
 * Plan §8.10: each file is checked in the browser, sent straight to Storage through a signed
 * URL (with progress) and then checked by the server (size + magic bytes).
 */
export function useFileUploads(purpose: UploadPurpose) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const counter = useRef(0);
  const rules = uploadRules[purpose];

  const patch = useCallback((key: string, change: Partial<UploadItem>) => {
    setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i)));
  }, []);

  const uploadOne = useCallback(
    async (key: string, file: File) => {
      const signed = await createUploadUrl({
        purpose,
        fileName: file.name,
        mime: file.type,
        size: file.size,
      });
      if (!signed.ok) {
        patch(key, {
          status: "error",
          error:
            signed.code === "rate_limited" ? "rate_limited" : errorFromField(signed.fieldErrors),
        });
        return;
      }
      try {
        await putWithProgress(signed.data.signedUrl, file, signed.data.contentType, (progress) =>
          patch(key, { progress }),
        );
      } catch {
        patch(key, { status: "error", error: "network" });
        return;
      }
      patch(key, { status: "verifying", progress: 100 });
      const verified = await verifyUpload({ fileId: signed.data.fileId });
      patch(
        key,
        verified.ok
          ? { status: "done", fileId: verified.data.fileId }
          : { status: "error", error: errorFromField(verified.fieldErrors) },
      );
    },
    [patch, purpose],
  );

  const add = useCallback(
    (files: Iterable<File>) => {
      const active = items.filter((i) => i.status !== "error").length;
      const next: UploadItem[] = [];
      for (const file of files) {
        const key = `u${++counter.current}`;
        const base = { key, name: file.name, size: file.size, progress: 0 };
        const check = checkFile(purpose, file);
        if (active + next.filter((n) => n.status !== "error").length >= rules.maxFiles) {
          next.push({ ...base, status: "error", error: "tooMany" });
        } else if (!check.ok) {
          next.push({ ...base, status: "error", error: check.reason });
        } else {
          next.push({ ...base, status: "uploading" });
          void uploadOne(key, file).catch(() => patch(key, { status: "error", error: "network" }));
        }
      }
      setItems((all) => [...all, ...next]);
    },
    [items, patch, purpose, rules.maxFiles, uploadOne],
  );

  // An abandoned upload stays in `incoming` and is deleted by the cleanup cron after 24 h.
  const remove = useCallback(
    (key: string) => setItems((all) => all.filter((i) => i.key !== key)),
    [],
  );

  return {
    items,
    add,
    remove,
    /** File ids ready to submit. */
    fileIds: items.flatMap((i) => (i.status === "done" && i.fileId ? [i.fileId] : [])),
    busy: items.some((i) => i.status === "uploading" || i.status === "verifying"),
    full: items.filter((i) => i.status !== "error").length >= rules.maxFiles,
  };
}
