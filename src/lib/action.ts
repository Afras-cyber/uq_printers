import { z } from "zod";

// Shared server-action result (Plan §9). `message` is an i18n key under `errors.*` in en.json.
export type ActionErrorCode =
  | "validation"
  | "rate_limited"
  | "bot_check"
  | "closed"
  | "out_of_stock"
  | "invalid_coupon"
  | "not_found"
  | "forbidden"
  | "conflict"
  | "server";

export type ActionFailure = {
  ok: false;
  code: ActionErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type ActionResult<T> = { ok: true; data: T } | ActionFailure;

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(code: ActionErrorCode, fieldErrors?: Record<string, string[]>): ActionFailure {
  return { ok: false, code, message: `errors.${code}`, ...(fieldErrors && { fieldErrors }) };
}

// Pipeline every action goes through. Today: zod parse → handler → error mapping.
// S6.2 adds Turnstile, rate limit and idempotency steps here so no action can skip them.
export function createAction<Schema extends z.ZodType, T>(
  schema: Schema,
  handler: (input: z.output<Schema>) => Promise<ActionResult<T>>,
) {
  return async (rawInput: unknown): Promise<ActionResult<T>> => {
    const parsed = schema.safeParse(rawInput);
    if (!parsed.success) {
      const { fieldErrors } = z.flattenError(parsed.error);
      return fail("validation", fieldErrors as Record<string, string[]>);
    }

    try {
      return await handler(parsed.data);
    } catch (error) {
      // Log only the error class: driver messages can contain phone numbers or addresses.
      console.error(
        "[action] unexpected error",
        error instanceof Error ? error.name : typeof error,
      );
      return fail("server");
    }
  };
}
