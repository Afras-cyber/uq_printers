import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "unique-printers",
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
