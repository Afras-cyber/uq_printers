import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

// Feature queries against the hosted dev DB as `anon` (ADR-003): checks select syntax, RLS
// and mapping end to end. Needs .env.local; run with `pnpm test:integration`.
const envFile = path.resolve(import.meta.dirname, ".env.local");
// Only public values: queries use the anon key, never the service role.
const publicEnv = Object.fromEntries(
  Object.entries(existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {}).filter(
    ([key]) => key.startsWith("NEXT_PUBLIC_"),
  ),
);

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    setupFiles: ["./vitest.integration.setup.ts"],
    env: publicEnv,
    testTimeout: 15_000,
  },
});
