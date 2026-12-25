import { config } from "zod";

// Runs before any other client code. Without this, zod tries `new Function` once per page, which
// the Content-Security-Policy blocks and reports (ADR-014).
config({ jitless: true });
