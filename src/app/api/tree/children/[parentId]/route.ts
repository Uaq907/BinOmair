import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { displayFirstName } from "@/lib/tree";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ parentId: string }> },
) {
  const { parentId } = await ctx.params;

  const [parent, children, allLinks] = await Promise.all([
    prisma.person.findUnique({ where: { id: parentId }, select: { id: true } }),
    prisma.person.findMany({
      where: { fatherId: parentId },
      orderBy: [{ siblingOrder: "asc" }, { firstName: "asc" }],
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
    }),
    prisma.person.findMany({ select: { id: true, fatherId: true } }),
  ]);

  if (!parent) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const countKids = (id: string) => allLinks.filter((p) => p.fatherId === id).length;

  const nodes = children.map((c) => {
    const childCount = countKids(c.id);
    return {
      id: c.id,
      name: displayFirstName(c),
      data: { ...c, childCount, lazyUnloaded: childCount > 0 },
      children: childCount > 0 ? undefined : undefined,
    };
  });

  return NextResponse.json({ parentId, children: nodes });
}