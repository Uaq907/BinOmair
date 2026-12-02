import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { displayFirstName } from "@/lib/tree";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ parentId: string }> },
) {
  const { parentId } = await ctx.params;

  const [parent, children, allLinks, pathRows] = await Promise.all([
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
    prisma.person.findMany({
      select: {
        id: true,
        firstName: true,
        fatherId: true,
        motherId: true,
        gender: true,
        isTreeRoot: true,
        treeDisplayName: true,
        isDeceased: true,
        phone: true,
        photoUrl: true,
        notes: true,
        fatherNameText: true,
      },
    }),
  ]);

  if (!parent) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const countKids = (id: string) => allLinks.filter((p) => p.fatherId === id).length;
  const byId = new Map(pathRows.map((p) => [p.id, p as DbPersonRow]));

  const nodes = children.map((c) => {
    const childCount = countKids(c.id);
    const { pathKey } = buildPathForPerson({ ...c, phone: null, notes: null, fatherNameText: null }, byId);
    return {
      id: c.id,
      name: displayFirstName(c),
      pathKey,
      childCount,
      data: { ...c, childCount, lazyUnloaded: childCount > 0 },
    };
  });

  return NextResponse.json({ parentId, children: nodes });
}