import { beforeEach, describe, expect, it, vi } from "vitest";

const bucket = {
  exists: vi.fn(),
  info: vi.fn(),
  createSignedUrl: vi.fn(),
  remove: vi.fn(),
  move: vi.fn(),
  list: vi.fn(),
};
const single = vi.fn();
const insert = vi.fn(() => ({ select: () => ({ single }) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ storage: { from: () => bucket }, from: () => ({ insert }) }),
}));

const { attachUploads, deleteStaleUploads, inspectUpload } = await import("./server");

const PDF_ID = "print/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf";
const SLIP_ID = "slip/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.png";

function stored(size: number, content: string | Uint8Array<ArrayBuffer>) {
  bucket.exists.mockResolvedValue({ data: true, error: null });
  bucket.info.mockResolvedValue({ data: { size }, error: null });
  bucket.createSignedUrl.mockResolvedValue({
    data: { signedUrl: "https://storage/signed" },
    error: null,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          (typeof content === "string" ? new TextEncoder().encode(content) : content) as BodyInit,
        ),
    ),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  bucket.remove.mockResolvedValue({ data: [], error: null });
  bucket.move.mockResolvedValue({ data: {}, error: null });
  single.mockResolvedValue({ data: { id: "file-1" }, error: null });
});

describe("inspectUpload", () => {
  it("accepts a real PDF and reads only its first bytes", async () => {
    stored(5000, "%PDF-1.7 rest");
    await expect(inspectUpload(PDF_ID)).resolves.toEqual({
      path: PDF_ID,
      size: 5000,
      mime: "application/pdf",
    });
    const [, init] = vi.mocked(fetch).mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toEqual({ Range: "bytes=0-4095" });
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("deletes a file whose bytes do not match its extension", async () => {
    stored(5000, "<html><script>alert(1)</script>");
    await expect(inspectUpload(PDF_ID)).resolves.toBeNull();
    expect(bucket.remove).toHaveBeenCalledWith([PDF_ID]);
  });

  it("deletes a slip over 10 MB even though the bucket allows 20 MB", async () => {
    stored(11 * 1024 * 1024, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    await expect(inspectUpload(SLIP_ID)).resolves.toBeNull();
    expect(bucket.remove).toHaveBeenCalledWith([SLIP_ID]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns null for a missing file or a path the server never issued", async () => {
    bucket.exists.mockResolvedValue({ data: false, error: { message: "not found" } });
    await expect(inspectUpload(PDF_ID)).resolves.toBeNull();
    await expect(inspectUpload("print/../../orders/x.pdf")).resolves.toBeNull();
    expect(bucket.remove).not.toHaveBeenCalled();
  });
});

describe("attachUploads", () => {
  it("moves checked files to orders/<orderId>/ and records them", async () => {
    stored(5000, "%PDF-1.7");
    await expect(
      attachUploads("order-1", "design", [{ fileId: PDF_ID, originalName: "Wedding card.pdf" }]),
    ).resolves.toEqual(["file-1"]);
    expect(bucket.move).toHaveBeenCalledWith(
      PDF_ID,
      "order-1/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf",
      {
        destinationBucket: "orders",
      },
    );
    expect(insert).toHaveBeenCalledWith({
      order_id: "order-1",
      path: "order-1/0f8c1d2e-aaaa-4bbb-8ccc-1234567890ab.pdf",
      kind: "design",
      original_name: "Wedding card.pdf",
      mime: "application/pdf",
      size: 5000,
    });
  });

  it("skips rejected files", async () => {
    stored(5000, "MZ not a pdf");
    await expect(attachUploads("order-1", "design", [{ fileId: PDF_ID }])).resolves.toEqual([]);
    expect(bucket.move).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("deleteStaleUploads", () => {
  it("removes uploads older than 24 hours in each folder", async () => {
    const now = new Date("2026-12-14T12:00:00Z");
    bucket.list.mockImplementation(async (folder: string) => ({
      data:
        folder === "print"
          ? [
              { id: "1", name: "old.pdf", created_at: "2026-12-13T11:00:00Z" },
              { id: "2", name: "new.pdf", created_at: "2026-12-14T11:00:00Z" },
            ]
          : [],
      error: null,
    }));
    await expect(deleteStaleUploads(now)).resolves.toBe(1);
    expect(bucket.remove).toHaveBeenCalledWith(["print/old.pdf"]);
  });
});
