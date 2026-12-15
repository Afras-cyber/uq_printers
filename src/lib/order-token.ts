import { createHmac, timingSafeEqual } from "node:crypto";

// Signed order-access token for the `up_order_{code}` cookie (Plan §7 "Order access without
// accounts"): "<code>.<expiresAtSeconds>.<hmac>". Pure functions; the secret is passed in.

export const ORDER_ACCESS_TTL_SECONDS = 7 * 24 * 60 * 60;

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createOrderToken(code: string, secret: string, now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + ORDER_ACCESS_TTL_SECONDS;
  const payload = `${code}.${expiresAt}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyOrderToken(code: string, token: string, secret: string, now = Date.now()) {
  const lastDot = token.lastIndexOf(".");
  if (lastDot <= 0) return false;

  const payload = token.slice(0, lastDot);
  const [tokenCode, expiresAt, ...rest] = payload.split(".");
  if (rest.length > 0 || tokenCode !== code || !/^\d+$/.test(expiresAt ?? "")) return false;
  if (Number(expiresAt) * 1000 <= now) return false;

  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(token.slice(lastDot + 1));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
