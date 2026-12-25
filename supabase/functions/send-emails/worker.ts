import { renderEmail, type OutboxEmail } from "./render.ts";

export type WorkerConfig = {
  supabaseUrl: string;
  serviceRoleKey: string;
  resendApiKey: string;
  mailFrom: string;
  siteUrl: string;
};

// Resend allows two requests a second by default.
const SEND_GAP_MS = 550;

async function rpc(config: WorkerConfig, name: string, args: Record<string, unknown>) {
  const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${name}_${res.status}`);
  return res;
}

/** Sends one email. Returns null, or a short code without personal data (Plan §7). */
async function send(config: WorkerConfig, email: OutboxEmail): Promise<string | null> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
        // A retry after a lost answer does not send the email twice.
        "Idempotency-Key": email.id,
      },
      body: JSON.stringify({
        from: `${email.shop_name.replace(/["<>\r\n]/g, "")} <${config.mailFrom}>`,
        to: [email.to],
        ...renderEmail(email, config.siteUrl),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    await res.body?.cancel();
    return res.ok ? null : `resend_${res.status}`;
  } catch {
    return "send_failed";
  }
}

/** One run: claims the due emails, sends them one by one and records each result. */
export async function drainOutbox(config: WorkerConfig, gapMs = SEND_GAP_MS) {
  const claimed = await rpc(config, "claim_outbox", { p_limit: 20 });
  const emails = (await claimed.json()) as OutboxEmail[];
  let sent = 0;
  for (const [index, email] of emails.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, gapMs));
    const error = await send(config, email);
    // A result that cannot be saved leaves the row queued; the others still go out.
    const saved = await rpc(config, "finish_outbox", { p_id: email.id, p_error: error }).then(
      () => true,
      () => false,
    );
    if (!error && saved) sent += 1;
  }
  return { sent, failed: emails.length - sent };
}
