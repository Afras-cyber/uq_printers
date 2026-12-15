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

/** A pipeline step before the handler: `null` lets the call through, a failure stops it. */
export type ActionGuard<Input> = (input: Input) => Promise<ActionFailure | null>;

type ActionOptions<Input> = {
  /**
   * Run in order after zod parsing (server-only guards in `action-guards.ts`: rate limit,
   * Turnstile). Idempotency keys are enforced inside the order RPCs themselves.
   */
  guards?: ActionGuard<Input>[];
};

// Pipeline every action goes through: zod parse → guards → handler → error mapping.
export function createAction<Schema extends z.ZodType, T>(
  schema: Schema,
  handler: (input: z.output<Schema>) => Promise<ActionResult<T>>,
  { guards = [] }: ActionOptions<z.output<Schema>> = {},
) {
  return async (rawInput: unknown): Promise<ActionResult<T>> => {
    const parsed = schema.safeParse(rawInput);
    if (!parsed.success) {
      const { fieldErrors } = z.flattenError(parsed.error);
      return fail("validation", fieldErrors as Record<string, string[]>);
    }

    try {
      for (const guard of guards) {
        const failure = await guard(parsed.data);
        if (failure) return failure;
      }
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

// Order RPCs raise P0001 with an ActionResult code as the message (S6.1 migration).
const RPC_FAILURE_CODES = new Set<ActionErrorCode>([
  "validation",
  "not_found",
  "out_of_stock",
  "invalid_coupon",
  "forbidden",
  "conflict",
]);

/** Maps a domain error raised by an order RPC to its failure, or null for anything else. */
export function rpcFailure(error: { code?: string; message: string }): ActionFailure | null {
  if (error.code !== "P0001") return null;
  const code = error.message as ActionErrorCode;
  return RPC_FAILURE_CODES.has(code) ? fail(code) : null;
}
