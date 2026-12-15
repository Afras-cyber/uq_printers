import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field } from "./field";
import { Input } from "./input";

function renderField(error?: string) {
  render(
    <Field id="phone" label="Phone number" hint="We text order updates." error={error}>
      {(control) => <Input {...control} />}
    </Field>,
  );
  return screen.getByLabelText("Phone number");
}

describe("Field", () => {
  it("links the control to its label and hint", () => {
    const input = renderField();
    expect(input).toHaveAccessibleDescription("We text order updates.");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks the control invalid and announces the error before the hint", () => {
    const input = renderField("Enter a valid mobile number.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(
      "Enter a valid mobile number. We text order updates.",
    );
  });
});
