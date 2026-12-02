import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { formatArabicPatronymic } from "@/lib/person-lineage";
import { getSession, canEditFamily } from "@/lib/auth";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ personId: string }> },
) {
  const { personId } = await ctx.params;
  const person = await prisma.person.findUnique({
    where: { id: personId },
    include: {
      father: { select: { id: true, firstName: true } },
      mother: { select: { id: true, firstName: true } },
      marriagesAsHusband: { include: { wife: true }, orderBy: { sortOrder: "asc" } },
      marriagesAsWife: { include: { husband: true } },
      childrenAsFather: {
        select: {
          id: true,
          firstName: true,
          gender: true,
          motherId: true,
          mother: { select: { id: true, firstName: true } },
        },
      },
      childrenAsMother: {
        select: { id: true, firstName: true, gender: true, fatherId: true },
      },
    },
  });

  if (!person) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const session = await getSession();
  const canEdit = Boolean(session && canEditFamily(session.role));

  const all = await prisma.person.findMany({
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
  });
  const byId = new Map(all.map((p) => [p.id, p as DbPersonRow]));
  const { path } = buildPathForPerson(person as DbPersonRow, byId);

  const spouses = [
    ...person.marriagesAsHusband.map((m) => ({
      id: m.wife.id,
      firstName: m.wife.firstName,
      fatherNameText: m.wife.fatherNameText,
      fullName: formatArabicPatronymic(
        buildPathForPerson(m.wife as DbPersonRow, byId).path,
      ),
      external: !m.wife.fatherId && Boolean(m.wife.fatherNameText),
    })),
    ...person.marriagesAsWife.map((m) => ({
      id: m.husband.id,
      firstName: m.husband.firstName,
      fatherNameText: m.husband.fatherNameText,
      fullName: formatArabicPatronymic(
        buildPathForPerson(m.husband as DbPersonRow, byId).path,
      ),
      external: false,
    })),
  ];

  return NextResponse.json({
    personId,
    firstName: person.firstName,
    gender: person.gender,
    fatherNameText: person.fatherNameText,
    fatherId: person.fatherId,
    canEdit,
    patronymicTree: {
      pathKey: path.join(" > "),
      fullName: formatArabicPatronymic(path),
    },
    spouses,
    childrenAsFather: person.childrenAsFather,
    childrenAsMother: person.childrenAsMother,
  });
}