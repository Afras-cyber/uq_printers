import { describe, expect, it } from "vitest";
import {
  quoteFormSchema,
  reloadFormSchema,
  rupeesToCents,
  submitQuoteRequestSchema,
} from "./schemas";

const base = {
  name: " Nimal ",
  phone: "077 123 4567",
  quantity: "150",
  date: "",
  notes: "",
  description: "",
};

/** First message per field, as the form shows it. */
function issues(schema: typeof quoteFormSchema, value: unknown) {
  const result = schema.safeParse(value);
  if (result.success) return {};
  const first: Record<string, string> = {};
  for (const issue of result.error.issues) first[String(issue.path[0])] ??= issue.message;
  return first;
}

describe("quoteFormSchema", () => {
  it("normalises a quote request", () => {
    expect(
      quoteFormSchema.parse({ ...base, variant: "quote", date: "2027-02-14", notes: "Gold" }),
    ).toEqual({
      variant: "quote",
      name: "Nimal",
      phone: "+94771234567",
      quantity: 150,
      date: "2027-02-14",
      notes: "Gold",
    });
  });

  it("checks quantity as a whole number from 1 to 10,000", () => {
    expect(issues(quoteFormSchema, { ...base, variant: "quote", quantity: "" })).toEqual({
      quantity: "quantityRequired",
    });
    expect(issues(quoteFormSchema, { ...base, variant: "quote", quantity: "1.5" })).toEqual({
      quantity: "quantityInvalid",
    });
    expect(issues(quoteFormSchema, { ...base, variant: "quote", quantity: "10001" })).toEqual({
      quantity: "quantityInvalid",
    });
  });

  it("needs a description for other printing and a paper size for photocopies", () => {
    expect(issues(quoteFormSchema, { ...base, variant: "custom" })).toEqual({
      description: "descriptionRequired",
    });
    expect(issues(quoteFormSchema, { ...base, variant: "file" })).toEqual({
      paperSize: "paperSizeRequired",
    });
    expect(issues(quoteFormSchema, { ...base, variant: "file", paperSize: "a3" })).toEqual({});
  });
});

describe("submitQuoteRequestSchema", () => {
  const request = {
    ...base,
    variant: "file",
    paperSize: "a4",
    serviceSlug: "photocopy-laminating",
    idempotencyKey: "0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab",
    turnstileToken: "token",
  };

  it("needs a file for photocopies and only accepts server-issued file ids", () => {
    expect(submitQuoteRequestSchema.safeParse(request).success).toBe(false);
    const file = { fileId: "print/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf", name: "notes.pdf" };
    expect(submitQuoteRequestSchema.safeParse({ ...request, files: [file] }).success).toBe(true);
    expect(
      submitQuoteRequestSchema.safeParse({
        ...request,
        files: [{ ...file, fileId: "../orders/x.pdf" }],
      }).success,
    ).toBe(false);
  });

  it("only accepts slug-like picker options and design slugs", () => {
    const file = { fileId: "print/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf", name: "a.pdf" };
    expect(
      submitQuoteRequestSchema.safeParse({ ...request, files: [file], options: { size: "<b>" } })
        .success,
    ).toBe(false);
    expect(
      submitQuoteRequestSchema.safeParse({ ...request, files: [file], designSlug: "Bad Slug" })
        .success,
    ).toBe(false);
  });
});

describe("reloadFormSchema", () => {
  it("accepts Sri Lankan mobiles only", () => {
    expect(reloadFormSchema.parse({ name: "Kamal", reloadPhone: "071 234 5678" }).reloadPhone).toBe(
      "+94712345678",
    );
    expect(reloadFormSchema.safeParse({ name: "Kamal", reloadPhone: "011 234 5678" }).success).toBe(
      false,
    );
  });
});

describe("rupeesToCents", () => {
  it("converts whole rupees only", () => {
    expect(rupeesToCents("750")).toBe(75000);
    expect(rupeesToCents("1,500")).toBe(150000);
    expect(rupeesToCents("7.50")).toBeNull();
    expect(rupeesToCents("")).toBeNull();
  });
});
