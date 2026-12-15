import { NextResponse, type NextRequest } from "next/server";
import { getOrderView } from "@/features/tracking/queries";

/** Polling source for /track/[code] (30 s while visible). Cookie required; never cached. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const view = /^UP-\d{4,}$/.test(code) ? await getOrderView(code) : null;
  const headers = { "Cache-Control": "private, no-store" };
  return view
    ? NextResponse.json(view, { headers })
    : NextResponse.json({ error: "not_found" }, { status: 404, headers });
}
