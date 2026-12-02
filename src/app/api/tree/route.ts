import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy } from "@/lib/tree";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lazy = searchParams.get("lazy") === "1";
  const maxDepth = Number(searchParams.get("maxDepth") ?? "4");

  if (lazy) {
    const { loadPublicTree } = await import("@/lib/load-tree");
    const root = await loadPublicTree({ lazy: true, maxDepth: Number.isFinite(maxDepth) ? maxDepth : 4 });
    return NextResponse.json({ root, lazy: true, maxDepth });
  }

  const people = await prisma.person.findMany({
    select: {
      id: true,
      firstName: true,
      gender: true,
      isDeceased: true,
      isTreeRoot: true,
      treeDisplayName: true,
      photoUrl: true,
      showPhotoPublic: true,
      fatherId: true,
      motherId: true,
      siblingOrder: true,
    },
  });

  const enriched = people.map((p) => ({
    ...p,
    displayName: p.treeDisplayName ?? p.firstName,
  }));

  const forest = buildForest(enriched);
  const root = toD3Hierarchy(forest);

  return NextResponse.json({ root });
}