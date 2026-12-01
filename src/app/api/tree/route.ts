import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy } from "@/lib/tree";

export async function GET() {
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