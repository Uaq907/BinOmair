import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { displayNameFor } from "@/lib/person-display";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";

const childSelect = {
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
  fatherNameText: true,
  showFullNamePublic: true,
  showFatherNamePublic: true,
} as const;

const pathSelect = {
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
  showFullNamePublic: true,
  showFatherNamePublic: true,
} as const;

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
      select: childSelect,
    }),
    prisma.person.findMany({ select: { id: true, fatherId: true } }),
    prisma.person.findMany({ select: pathSelect }),
  ]);

  if (!parent) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const countKids = (id: string) => allLinks.filter((p) => p.fatherId === id).length;
  const byId = new Map(pathRows.map((p) => [p.id, p as DbPersonRow]));

  const nodes = children.map((c) => {
    const childCount = countKids(c.id);
    const lookup = { ...c, phone: null, notes: null };
    const displayName = displayNameFor(lookup, byId, true);
    const { pathKey } = buildPathForPerson(lookup, byId);
    return {
      id: c.id,
      name: displayName,
      pathKey,
      childCount,
      data: {
        ...c,
        displayName,
        childCount,
        lazyUnloaded: childCount > 0,
      },
    };
  });

  return NextResponse.json({ parentId, children: nodes });
}