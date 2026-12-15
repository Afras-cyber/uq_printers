import { describe, expect, it } from "vitest";
import { whatsappHref } from "./whatsapp";

describe("whatsappHref", () => {
  it("strips everything but digits from the number", () => {
    expect(whatsappHref(undefined, "+94 77 123-4567")).toBe("https://wa.me/94771234567");
  });

  it("URL-encodes a prefilled question", () => {
    expect(whatsappHref("Do you print A3 & A2?", "+94771234567")).toBe(
      "https://wa.me/94771234567?text=Do+you+print+A3+%26+A2%3F",
    );
  });
});
