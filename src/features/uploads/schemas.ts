import { z } from "zod";
import { UPLOAD_PATH, uploadPurposes } from "./file-types";

/** `createUploadUrl` input: what the browser says about the file; the server re-checks. */
export const createUploadUrlSchema = z.object({
  purpose: z.enum(uploadPurposes),
  fileName: z.string().trim().min(1).max(200),
  mime: z.string().max(120),
  size: z.number().int().min(0),
});

/** A file id is its `incoming` object path, e.g. `print/<uuid>.pdf`. */
export const fileIdSchema = z.string().regex(UPLOAD_PATH);

export const verifyUploadSchema = z.object({ fileId: fileIdSchema });

export type CreateUploadUrlInput = z.input<typeof createUploadUrlSchema>;
