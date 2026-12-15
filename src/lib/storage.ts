import { publicEnv } from "@/lib/env";

// Public URL of an object in the `catalog` bucket (allowed by next.config images.remotePatterns).
export function catalogImageUrl(path: string) {
  const key = path.split("/").map(encodeURIComponent).join("/");
  return `${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalog/${key}`;
}
