"use server";

import { createAction, fail, ok, type ActionResult } from "@/lib/action";
import { rateLimitByIp } from "@/lib/action-guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkFile, STORED_MIME } from "./file-types";
import { createUploadUrlSchema, verifyUploadSchema } from "./schemas";
import { INCOMING_BUCKET, inspectUpload } from "./server";

// Five print files per quote plus retries; caps storage abuse from one address.
const uploadsPerWindow = rateLimitByIp({ scope: "upload", limit: 40, windowSeconds: 600 });

export type SignedUpload = {
  /** Object path in `incoming`; pass it to the order/quote action as the file id. */
  fileId: string;
  signedUrl: string;
  /** Content-Type to send with the upload: the canonical type, always in the bucket allow-list. */
  contentType: string;
};

const runCreateUploadUrl = createAction(
  createUploadUrlSchema,
  async (input): Promise<ActionResult<SignedUpload>> => {
    const check = checkFile(input.purpose, {
      name: input.fileName,
      type: input.mime,
      size: input.size,
    });
    if (!check.ok) return fail("validation", { file: [`uploads.errors.${check.reason}`] });

    const fileId = `${input.purpose}/${crypto.randomUUID()}.${check.ext}`;
    const { data, error } = await createAdminClient()
      .storage.from(INCOMING_BUCKET)
      .createSignedUploadUrl(fileId);
    if (error) throw error;
    return ok({ fileId, signedUrl: data.signedUrl, contentType: STORED_MIME[check.kind] });
  },
  { guards: [uploadsPerWindow] },
);

const runVerifyUpload = createAction(
  verifyUploadSchema,
  async ({ fileId }): Promise<ActionResult<{ fileId: string }>> => {
    const upload = await inspectUpload(fileId);
    return upload ? ok({ fileId }) : fail("validation", { file: ["uploads.errors.content"] });
  },
  { guards: [uploadsPerWindow] },
);

/**
 * Plan §8.10 step 1: a signed URL for one upload to the private `incoming` bucket, after
 * checking the name, type and size for its purpose (10 MB slips, 20 MB print files).
 */
export async function createUploadUrl(input: unknown) {
  return runCreateUploadUrl(input);
}

/**
 * After the browser finishes uploading: checks the stored size and magic bytes, deleting the
 * file if it is not what its extension says. The order/quote action checks again on attach.
 */
export async function verifyUpload(input: unknown) {
  return runVerifyUpload(input);
}
