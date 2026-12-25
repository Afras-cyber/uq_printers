import { drainOutbox } from "./worker.ts";

// Supabase Edge Function (Deno): drains notification_outbox through Resend (Plan §8.11,
// ADR-013). Called every minute by pg_cron with `Authorization: Bearer <CRON_SECRET>`.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

async function digest(text: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

// Hashes first, so the comparison takes the same time whatever was sent.
async function sameSecret(given: string, expected: string) {
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]!), 0) === 0;
}

Deno.serve(async (request) => {
  const cronSecret = Deno.env.get("CRON_SECRET");
  const authorization = request.headers.get("authorization") ?? "";
  if (!cronSecret || !(await sameSecret(authorization, `Bearer ${cronSecret}`))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const mailFrom = Deno.env.get("MAIL_FROM");
  const siteUrl = Deno.env.get("SITE_URL");
  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !mailFrom || !siteUrl) {
    // Nothing is claimed, so the queue waits until the secrets are set.
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  try {
    return Response.json(
      await drainOutbox({ supabaseUrl, serviceRoleKey, resendApiKey, mailFrom, siteUrl }),
    );
  } catch (error) {
    console.error("[send-emails]", error instanceof Error ? error.message : "error");
    return Response.json({ error: "send_emails_failed" }, { status: 500 });
  }
});
