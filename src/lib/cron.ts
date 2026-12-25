import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env.server";

function authorized(request: NextRequest): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${getServerEnv().CRON_SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Route handler for a scheduled job (Plan §9): needs `Authorization: Bearer <CRON_SECRET>` and
 * answers with the job's counts. Only the error's name is logged, never customer data.
 */
export function cronHandler(name: string, job: () => Promise<Record<string, unknown>>) {
  return async function handler(request: NextRequest) {
    if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    try {
      return NextResponse.json(await job());
    } catch (error) {
      console.error(`[cron/${name}]`, error instanceof Error ? error.name : "error");
      return NextResponse.json({ error: `${name}_failed` }, { status: 500 });
    }
  };
}
