import "server-only";
import { ORDERS_BUCKET } from "@/features/uploads/server";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";

const SIGNED_URL_SECONDS = 10 * 60;
const MAX_ROWS = 50;

export type SlipQueueRow = {
  paymentId: string;
  amountCents: number;
  uploadedAt: string;
  order: { id: string; code: string; name: string; kind: string; totalCents: number };
  slip: { url: string | null; mime: string; name: string | null } | null;
};

/**
 * /admin/payments (Plan §8.6): slips waiting for review, oldest first, with short-lived signed
 * links made on the server. Read with the staff session (RLS: is_staff()).
 */
export async function listSlipQueue() {
  const supabase = await createClient();
  const result = await supabase
    .from("payments")
    .select(
      `id, amount_cents, updated_at,
       orders!inner ( id, code, name, kind, total_cents, status ),
       order_files!payments_slip_file_id_fkey ( path, mime, original_name )`,
    )
    .eq("status", "slip_uploaded")
    .eq("orders.status", "payment_review")
    .order("updated_at", { ascending: true })
    .limit(MAX_ROWS);
  if (result.error) throw new QueryError("listSlipQueue", result.error);

  const paths = result.data.flatMap((p) => (p.order_files ? [p.order_files.path] : []));
  const signed = paths.length
    ? await supabase.storage.from(ORDERS_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS)
    : { data: [], error: null };
  if (signed.error) throw new QueryError("listSlipQueue.files", signed.error);
  const urlByPath = new Map(signed.data.map((s) => [s.path, s.error ? null : s.signedUrl]));

  return result.data.map((p): SlipQueueRow => ({
    paymentId: p.id,
    amountCents: p.amount_cents,
    uploadedAt: p.updated_at,
    order: {
      id: p.orders.id,
      code: p.orders.code,
      name: p.orders.name,
      kind: p.orders.kind,
      totalCents: p.orders.total_cents,
    },
    slip: p.order_files
      ? {
          url: urlByPath.get(p.order_files.path) ?? null,
          mime: p.order_files.mime,
          name: p.order_files.original_name,
        }
      : null,
  }));
}
