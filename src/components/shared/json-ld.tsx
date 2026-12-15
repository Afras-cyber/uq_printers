import { serializeJsonLd } from "@/lib/seo";

/** Structured data for search engines; the payload is escaped by serializeJsonLd. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // Safe: serializeJsonLd escapes "<", so no value can end the script element.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
