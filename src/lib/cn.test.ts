import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("keeps a type-scale size next to a token text colour", () => {
    expect(cn("text-h1", "text-text-primary")).toBe("text-h1 text-text-primary");
  });

  it("lets a later type-scale size win over an earlier one", () => {
    expect(cn("text-body", "text-button")).toBe("text-button");
  });

  it("lets a later token colour win over an earlier one", () => {
    expect(cn("bg-surface", "bg-brand")).toBe("bg-brand");
  });
});
