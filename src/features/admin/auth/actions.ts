"use server";

import { redirect } from "next/navigation";
import { createAction, fail, ok, type ActionResult } from "@/lib/action";
import { consumeRateLimit, getClientIp, peekRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { recordAudit } from "./audit";
import { safeAdminPath } from "./rules";
import { confirmTotpSchema, signInSchema, totpSchema } from "./schemas";
import { canEnrollTotp, readStaffSession, type StaffSession } from "./session";

// Plan §7: login rate limit. Every attempt counts per address; per email only failures count,
// so a staff member signing in and out on a busy day is never locked out.
const LOGIN_WINDOW = 900;
const LOGIN_PER_IP = 10;
const LOGIN_FAILURES_PER_EMAIL = 5;
const TOTP_FAILURES_PER_USER = 5;

/** What the sign-in screen does next. */
export type AuthStep = { step: "totp" } | { step: "enroll" } | { step: "done"; next: string };

// One message for a wrong password, an unknown email and a non-staff account.
const invalidLogin = () => fail("validation", { form: ["admin.auth.errors.invalid"] });

async function stepAfter(
  session: StaffSession,
  next: string | undefined,
): Promise<ActionResult<AuthStep>> {
  switch (session.state) {
    case "needsTotp":
      return ok({ step: "totp" });
    case "needsEnrollment":
      return ok({ step: "enroll" });
    case "ok":
      await recordAudit(session.staff, {
        action: "auth.sign_in",
        table: "staff_profiles",
        rowId: session.staff.id,
      });
      return ok({ step: "done", next: safeAdminPath(next) });
    default:
      return invalidLogin();
  }
}

/** 2FA codes: 5 wrong codes per account per window, then wait (successes do not count). */
async function totpGuard(userId: string) {
  const key = rateLimitKey("admin_totp_fail", userId);
  const blocked = (await peekRateLimit(key, LOGIN_WINDOW)) >= TOTP_FAILURES_PER_USER;
  const wrong = async () => {
    await consumeRateLimit(key, 1000, LOGIN_WINDOW);
    return fail("validation", { code: ["totpWrong"] });
  };
  return { blocked, wrong };
}

const runSignIn = createAction(signInSchema, async ({ email, password, next }) => {
  const failKey = rateLimitKey("admin_login_fail", email);
  const [byIp, failures] = await Promise.all([
    consumeRateLimit(
      rateLimitKey("admin_login_ip", await getClientIp()),
      LOGIN_PER_IP,
      LOGIN_WINDOW,
    ),
    peekRateLimit(failKey, LOGIN_WINDOW),
  ]);
  if (!byIp || failures >= LOGIN_FAILURES_PER_EMAIL) return fail("rate_limited");
  const failed = async () => {
    await consumeRateLimit(failKey, 1000, LOGIN_WINDOW);
    return invalidLogin();
  };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return failed();

  const session = await readStaffSession(supabase);
  if (
    session.state === "signedOut" ||
    session.state === "notStaff" ||
    session.state === "expired"
  ) {
    // A real account without (active) staff access gets no session here.
    await supabase.auth.signOut({ scope: "local" });
    return failed();
  }
  return stepAfter(session, next);
});

/** /admin/login step 1: email + password → session, then 2FA if the account has it. */
export async function signIn(input: unknown) {
  return runSignIn(input);
}

const runVerifyTotp = createAction(totpSchema, async ({ code, next }) => {
  const supabase = await createClient();
  const session = await readStaffSession(supabase);
  if (session.state !== "needsTotp") return stepAfter(session, next);
  const guard = await totpGuard(session.staff.userId);
  if (guard.blocked) return fail("rate_limited");

  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) throw factors.error;
  const factor = factors.data.totp[0];
  if (!factor) return invalidLogin();
  const verified = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (verified.error) return guard.wrong();
  return stepAfter(await readStaffSession(supabase), next);
});

/** /admin/login step 2: the 6-digit code from the authenticator app (aal1 → aal2). */
export async function verifyTotp(input: unknown) {
  return runVerifyTotp(input);
}

export type TotpEnrollment = { factorId: string; qrCode: string; secret: string };

const runStartTotpEnrollment = createAction(
  totpSchema.pick({ next: true }),
  async (): Promise<ActionResult<TotpEnrollment>> => {
    const supabase = await createClient();
    const session = await readStaffSession(supabase);
    if (!canEnrollTotp(session)) return fail("forbidden");

    // Start again cleanly: drop factors from an earlier, unfinished setup.
    const factors = await supabase.auth.mfa.listFactors();
    if (factors.error) throw factors.error;
    for (const factor of factors.data.all) {
      if (factor.status === "unverified") {
        const removed = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (removed.error) throw removed.error;
      }
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Unique Printers admin",
      issuer: "Unique Printers",
    });
    if (error) throw error;
    return ok({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
  },
);

/** 2FA setup (required for owners): a new TOTP factor (QR code + secret) to confirm with a first code. */
export async function startTotpEnrollment(input: unknown) {
  return runStartTotpEnrollment(input);
}

const runConfirmTotpEnrollment = createAction(
  confirmTotpSchema,
  async ({ factorId, code, next }) => {
    const supabase = await createClient();
    const session = await readStaffSession(supabase);
    if (!canEnrollTotp(session)) return fail("forbidden");
    const guard = await totpGuard(session.staff.userId);
    if (guard.blocked) return fail("rate_limited");
    const verified = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (verified.error) return guard.wrong();
    await recordAudit(session.staff, {
      action: "auth.totp_enrolled",
      table: "staff_profiles",
      rowId: session.staff.id,
    });
    // Optional setup by someone already signed in: not another sign-in.
    if (session.state === "ok") return ok<AuthStep>({ step: "done", next: safeAdminPath(next) });
    return stepAfter(await readStaffSession(supabase), next);
  },
);

/** 2FA setup: the first code proves the app is set up; the session becomes aal2. */
export async function confirmTotpEnrollment(input: unknown) {
  return runConfirmTotpEnrollment(input);
}

/** Ends this browser's staff session. */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/admin/login");
}
