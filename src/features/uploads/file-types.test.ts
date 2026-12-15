import { describe, expect, it } from "vitest";
import { checkFile, matchesMagicBytes, UPLOAD_PATH } from "./file-types";
import { formatBytes } from "./format";

const MB = 1024 * 1024;
const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(
    parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)),
  );

describe("checkFile", () => {
  it("accepts slips up to 10 MB as JPG, PNG or PDF only", () => {
    expect(checkFile("slip", { name: "slip.JPEG", type: "image/jpeg", size: 2 * MB })).toEqual({
      ok: true,
      kind: "jpg",
      ext: "jpg",
    });
    expect(checkFile("slip", { name: "slip.pdf", type: "application/pdf", size: 11 * MB })).toEqual(
      {
        ok: false,
        reason: "size",
      },
    );
    expect(
      checkFile("slip", { name: "design.psd", type: "image/vnd.adobe.photoshop", size: 1 }),
    ).toEqual({
      ok: false,
      reason: "type",
    });
  });

  it("accepts print files up to 20 MB, including design formats browsers send untyped", () => {
    expect(checkFile("print", { name: "card.cdr", type: "", size: 19 * MB })).toMatchObject({
      ok: true,
      kind: "cdr",
    });
    expect(checkFile("print", { name: "names.csv", type: "text/csv", size: 10 })).toMatchObject({
      ok: true,
    });
    expect(
      checkFile("print", { name: "card.ai", type: "application/octet-stream", size: 10 }),
    ).toMatchObject({ ok: true });
    expect(
      checkFile("print", { name: "card.pdf", type: "application/pdf", size: 21 * MB }),
    ).toEqual({ ok: false, reason: "size" });
  });

  it("rejects a mismatched type, a missing extension, scripts and empty files", () => {
    expect(checkFile("print", { name: "photo.png", type: "application/pdf", size: 10 }).ok).toBe(
      false,
    );
    expect(checkFile("print", { name: "README", type: "", size: 10 }).ok).toBe(false);
    expect(checkFile("print", { name: "evil.html", type: "text/html", size: 10 }).ok).toBe(false);
    expect(checkFile("print", { name: "x.svg", type: "image/svg+xml", size: 10 }).ok).toBe(false);
    expect(checkFile("slip", { name: "slip.png", type: "image/png", size: 0 })).toEqual({
      ok: false,
      reason: "empty",
    });
  });
});

describe("matchesMagicBytes", () => {
  it("recognises each format by its signature", () => {
    expect(matchesMagicBytes("pdf", bytes("%PDF-1.7\n"))).toBe(true);
    expect(
      matchesMagicBytes("png", bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])),
    ).toBe(true);
    expect(matchesMagicBytes("jpg", bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(matchesMagicBytes("psd", bytes("8BPS", [0, 1]))).toBe(true);
    expect(matchesMagicBytes("ai", bytes("%PDF-1.5"))).toBe(true);
    expect(matchesMagicBytes("ai", bytes("%!PS-Adobe-3.0"))).toBe(true);
    expect(matchesMagicBytes("cdr", bytes("RIFF", [1, 2, 3, 4], "CDR9"))).toBe(true);
    expect(matchesMagicBytes("cdr", bytes([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(matchesMagicBytes("xlsx", bytes([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(matchesMagicBytes("xls", bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe(
      true,
    );
    expect(matchesMagicBytes("csv", new TextEncoder().encode("Name,Grade\nNimal,A\nකමල්,B\n"))).toBe(
      true,
    );
  });

  it("rejects disguised files", () => {
    expect(matchesMagicBytes("pdf", bytes("<html><script>"))).toBe(false);
    expect(matchesMagicBytes("jpg", bytes("%PDF-1.7"))).toBe(false);
    expect(matchesMagicBytes("png", bytes([0x4d, 0x5a, 0x90, 0]))).toBe(false); // Windows .exe
    expect(matchesMagicBytes("csv", bytes("a,b", [0], "c"))).toBe(false);
    expect(matchesMagicBytes("csv", bytes([0xff, 0xfe, 0x41, 0x00]))).toBe(false);
    expect(matchesMagicBytes("csv", new Uint8Array())).toBe(false);
  });

  it("tolerates a UTF-8 character cut off by the range read", () => {
    const sinhala = new TextEncoder().encode("Name\nකමල්");
    expect(matchesMagicBytes("csv", sinhala.subarray(0, sinhala.length - 1))).toBe(true);
  });
});

describe("UPLOAD_PATH", () => {
  it("only matches server-generated ids", () => {
    expect(UPLOAD_PATH.test("print/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf")).toBe(true);
    expect(UPLOAD_PATH.test("slip/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.jpg")).toBe(true);
    expect(UPLOAD_PATH.test("../orders/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf")).toBe(false);
    expect(UPLOAD_PATH.test("print/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.html")).toBe(false);
    expect(UPLOAD_PATH.test("other/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf")).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats sizes for file rows and limits", () => {
    expect(formatBytes(10 * MB)).toBe("10 MB");
    expect(formatBytes(1.24 * MB)).toBe("1.2 MB");
    expect(formatBytes(350 * 1024)).toBe("350 KB");
    expect(formatBytes(800)).toBe("800 B");
  });
});
