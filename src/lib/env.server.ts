import "server-only";
import { z } from "zod";

// Apart from env.ts, so not even the names of the secrets reach the browser bundle.
const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ORDER_COOKIE_SECRET: z.string().min(32),
  TURNSTILE_SECRET_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().min(1).optional(),
  MAIL_FROM: z.email().default("orders@uniqueprinters.lk"),
  CRON_SECRET: z.string().min(16),
  SENTRY_DSN: z.url().optional().or(z.literal("")),
  SENTRY_AUTH_TOKEN: z.string().optional(),
});

let cachedServerEnv: z.infer<typeof serverEnvSchema> | null = null;

export function getServerEnv() {
  if (cachedServerEnv) return cachedServerEnv;

  cachedServerEnv = serverEnvSchema.parse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ORDER_COOKIE_SECRET: process.env.ORDER_COOKIE_SECRET,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    MAIL_FROM: process.env.MAIL_FROM || undefined,
    CRON_SECRET: process.env.CRON_SECRET,
    SENTRY_DSN: process.env.SENTRY_DSN || undefined,
    SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN || undefined,
  });

  return cachedServerEnv;
}
