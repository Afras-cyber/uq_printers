/**
 * HTTP security headers for every response (Plan §7, ADR-014). No nonce: pages are prerendered,
 * so their inline scripts cannot carry a per-request value. Scripts are limited by origin.
 */
export function securityHeaders({ supabaseUrl, dev }: { supabaseUrl: string; dev: boolean }) {
  const supabase = new URL(supabaseUrl).origin;
  const realtime = supabase.replace(/^http/, "ws");
  const turnstile = "https://challenges.cloudflare.com";

  const csp: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React needs eval in development only.
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), turnstile],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supabase],
    "font-src": ["'self'"],
    "connect-src": ["'self'", supabase, realtime, ...(dev ? ["ws:"] : [])],
    // Turnstile, and the click-to-load map on /contact.
    "frame-src": [turnstile, "https://maps.google.com", "https://www.google.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  return [
    {
      key: "Content-Security-Policy",
      value: Object.entries(csp)
        .map(([name, sources]) => `${name} ${sources.join(" ")}`)
        .join("; "),
    },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}
