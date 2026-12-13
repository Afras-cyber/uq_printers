import type { MetadataRoute } from "next";

// Manifest colours cannot use CSS variables; these are the light `bg-page` and `brand`
// token values from docs/figma/tokens.json.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Unique Printers",
    short_name: "Unique Printers",
    description:
      "Printing, stationery, books and past papers in Avissawella. Order online and track with your order ID.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFBF5",
    theme_color: "#9A652F",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
