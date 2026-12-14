import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAction, fail, ok, rpcFailure } from "./action";
import en from "@/messages/en.json";

const schema = z.object({ name: z.string().min(1), qty: z.number().int().positive() });

describe("createAction", () => {
  it("passes parsed input to the handler", async () => {
    const action = createAction(schema, async (input) => ok(`${input.name} x${input.qty}`));
    await expect(action({ name: "Pen", qty: 2 })).resolves.toEqual({ ok: true, data: "Pen x2" });
  });

  it("returns field errors without calling the handler on invalid input", async () => {
    const handler = vi.fn();
    const result = await createAction(schema, handler)({ name: "", qty: 0 });
    expect(handler).not.toHaveBeenCalled();
    expect(result).toMatchObject({ ok: false, code: "validation", message: "errors.validation" });
    expect(result.ok === false && Object.keys(result.fieldErrors ?? {})).toEqual(["name", "qty"]);
  });

  it("maps unexpected errors to a generic server failure without leaking details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const action = createAction(schema, async () => {
      throw new Error("duplicate key (phone)=(+94771234567)");
    });
    await expect(action({ name: "Pen", qty: 1 })).resolves.toEqual(fail("server"));
    expect(JSON.stringify(log.mock.calls)).not.toContain("+94771234567");
    log.mockRestore();
  });
});

describe("createAction guards", () => {
  it("runs guards in order after parsing and stops at the first failure", async () => {
    const calls: string[] = [];
    const handler = vi.fn(async () => ok("done"));
    const action = createAction(schema, handler, {
      guards: [
        async (input) => {
          calls.push(`rate:${input.name}`);
          return null;
        },
        async () => {
          calls.push("bot");
          return fail("bot_check");
        },
        async () => {
          calls.push("never");
          return null;
        },
      ],
    });
    await expect(action({ name: "Pen", qty: 1 })).resolves.toEqual(fail("bot_check"));
    expect(calls).toEqual(["rate:Pen", "bot"]);
    expect(handler).not.toHaveBeenCalled();
  });

  it("does not run guards for invalid input", async () => {
    const guard = vi.fn(async () => null);
    await createAction(schema, async () => ok(1), { guards: [guard] })({ name: "" });
    expect(guard).not.toHaveBeenCalled();
  });

  it("reports a throwing guard as a server failure", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const action = createAction(schema, async () => ok(1), {
      guards: [
        async () => {
          throw new Error("rate limit db down");
        },
      ],
    });
    await expect(action({ name: "Pen", qty: 1 })).resolves.toEqual(fail("server"));
    log.mockRestore();
  });
});

describe("rpcFailure", () => {
  it("maps order RPC domain errors to their failure code", () => {
    expect(rpcFailure({ code: "P0001", message: "out_of_stock" })).toEqual(fail("out_of_stock"));
    expect(rpcFailure({ code: "P0001", message: "invalid_coupon" })).toEqual(
      fail("invalid_coupon"),
    );
    expect(rpcFailure({ code: "P0001", message: "not_found" })).toEqual(fail("not_found"));
  });

  it("ignores other errors so the action reports them as server failures", () => {
    expect(rpcFailure({ code: "P0001", message: "server" })).toBeNull();
    expect(rpcFailure({ code: "P0001", message: "duplicate key" })).toBeNull();
    expect(rpcFailure({ code: "23505", message: "validation" })).toBeNull();
  });
});

describe("error messages", () => {
  it("has an en.json message for every failure code", () => {
    const codes = [
      "validation",
      "rate_limited",
      "bot_check",
      "closed",
      "out_of_stock",
      "invalid_coupon",
      "not_found",
      "forbidden",
      "conflict",
      "server",
    ] as const;
    for (const code of codes) {
      const [, key] = fail(code).message.split(".");
      expect(en.errors[key as keyof typeof en.errors]).toBeTruthy();
    }
  });
});
