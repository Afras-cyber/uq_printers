import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAction, fail, ok } from "./action";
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
