import { NextResponse, type NextRequest } from "next/server";
import { loadGalleryParams, toGalleryQuery } from "@/features/gallery/gallery-params";
import { getGalleryPage } from "@/features/gallery/queries";

/**
 * Read-only gallery pages for "Load more" (`?…filters&cursor=`) and the filter sheet's live
 * count (`?…filters&count=1`). Same filters and parsing as the /gallery page.
 */
export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams;
  const query = toGalleryQuery(loadGalleryParams(search));
  const headers = { "Cache-Control": "public, max-age=60" };

  if (search.get("count") === "1") {
    const { total } = await getGalleryPage(query, null, 1);
    return NextResponse.json({ total }, { headers });
  }
  const page = await getGalleryPage(query, search.get("cursor"));
  return NextResponse.json(page, { headers });
}
