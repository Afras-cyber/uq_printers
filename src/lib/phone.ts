import { parsePhoneNumberFromString } from "libphonenumber-js";

// Sri Lankan mobile numbers are 07X XXX XXXX → +947XXXXXXXX.
const LK_MOBILE_E164 = /^\+947\d{8}$/;

// Normalises a Sri Lankan (default) or international number to E.164, or null if invalid.
// "0771234567", "077 123 4567" and "+94771234567" all become "+94771234567".
export function normalizePhone(input: string): string | null {
  const parsed = parsePhoneNumberFromString(input.trim(), "LK");
  return parsed?.isValid() ? parsed.number : null;
}

// Mobile reload needs a Sri Lankan mobile number, not a landline.
export function isLkMobile(e164: string): boolean {
  return LK_MOBILE_E164.test(e164);
}

// "+94771234567" → "077 123 4567" for Sri Lankan numbers, international format otherwise.
export function formatPhone(e164: string): string {
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return e164;
  return parsed.country === "LK" ? parsed.formatNational() : parsed.formatInternational();
}
