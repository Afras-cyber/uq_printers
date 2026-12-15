import type { MetadataRoute } from "next";

// Admin PWA (Plan §11.1 rule 5): staff add the panel to the counter phone's home screen.
// Served outside /admin on purpose: browsers fetch manifests without cookies, and the proxy
// would send that request to the sign-in page. Colours cannot use CSS variables here; they are
// the light `bg-page` and `brand` token values from docs/figma/tokens.json.
const manifest: MetadataRoute.Manifest = {
  id: "/admin",
  name: "Unique Printers Admin",
  short_name: "UP Admin",
  description: "Process orders, quotes and payments for Unique Printers.",
  start_url: "/admin",
  scope: "/admin",
  display: "standalone",
  orientation: "any",
  background_color: "#FFFBF5",
  theme_color: "#9A652F",
  icons: [
    { src: "/admin-icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/admin-icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    {
      src: "/admin-icons/maskable-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
};

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
