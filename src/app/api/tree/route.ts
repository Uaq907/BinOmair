import { NextResponse } from "next/server";
import { loadPublicTree } from "@/lib/load-tree";
import { getCachedFullTree } from "@/lib/tree-data-cache";
import { POSTER_HORIZONTAL_LAYOUT_VERSION } from "@/lib/poster-horizontal/engine";

const TREE_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
  "X-Poster-Layout": String(POSTER_HORIZONTAL_LAYOUT_VERSION),
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lazy = searchParams.get("lazy") === "1";
  const maxDepth = Number(searchParams.get("maxDepth") ?? "4");

  if (lazy) {
    const root = await loadPublicTree({ lazy: true, maxDepth: Number.isFinite(maxDepth) ? maxDepth : 4 });
    return NextResponse.json({ root, lazy: true, maxDepth });
  }

  const root = await getCachedFullTree();
  return NextResponse.json({ root }, { headers: TREE_CACHE_HEADERS });
}