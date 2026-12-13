import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getProductsByIds } from "@/features/catalog/queries";

const idsSchema = z.array(z.uuid()).max(50);

/**
 * Fresh prices and stock for the ids in a browser cart (read-only public catalogue data).
 * The server recomputes everything again when the order is placed.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("ids") ?? "";
  const parsed = idsSchema.safeParse(raw ? raw.split(",") : []);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_ids" }, { status: 400 });
  }
  const ids = [...new Set(parsed.data)].toSorted();
  const products = await getProductsByIds(ids);
  return NextResponse.json(products, { headers: { "Cache-Control": "private, no-store" } });
}
