import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { formatArabicPatronymic } from "@/lib/person-lineage";
import { getSession, canEditFamily } from "@/lib/auth";
import { canEditPerson } from "@/lib/permissions";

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
  const canEditThisPerson =
    Boolean(session) &&
    canEditFamily(session!.role) &&
    (await canEditPerson(session!, personId));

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

  type RelatedRow = {
    id: string;
    rel: string;
    firstName: string;
    fullName: string;
    inLineageTree: boolean;
    gender: string;
  };

  const relatedPeople: RelatedRow[] = [];

  if (person.father) {
    const fPath = buildPathForPerson(person.father as DbPersonRow, byId).path;
    relatedPeople.push({
      id: person.father.id,
      rel: "أب",
      firstName: person.father.firstName,
      fullName: formatArabicPatronymic(fPath),
      inLineageTree: true,
      gender: "MALE",
    });
  }
  if (person.mother) {
    const mPath = buildPathForPerson(person.mother as DbPersonRow, byId).path;
    relatedPeople.push({
      id: person.mother.id,
      rel: "أم",
      firstName: person.mother.firstName,
      fullName: formatArabicPatronymic(mPath),
      inLineageTree: true,
      gender: "FEMALE",
    });
  }
  for (const s of spouses) {
    const spouseRow = byId.get(s.id);
    relatedPeople.push({
      id: s.id,
      rel: person.gender === "MALE" ? "زوجة" : "زوج",
      firstName: s.firstName,
      fullName: s.fullName,
      inLineageTree: !s.external,
      gender: spouseRow?.gender ?? (person.gender === "MALE" ? "FEMALE" : "MALE"),
    });
  }
  const childIds = new Set<string>();
  for (const c of [...person.childrenAsFather, ...person.childrenAsMother]) {
    if (childIds.has(c.id)) continue;
    childIds.add(c.id);
    const full = byId.get(c.id);
    const cPath = full ? buildPathForPerson(full, byId).path : [c.firstName];
    relatedPeople.push({
      id: c.id,
      rel: c.gender === "MALE" ? "ابن" : "ابنة",
      firstName: c.firstName,
      fullName: formatArabicPatronymic(cPath),
      inLineageTree: Boolean(full?.fatherId),
      gender: c.gender,
    });
  }

  const inLineageWarning =
    !person.isTreeRoot && !person.fatherId
      ? "هذا الشخص غير مربوط بأب في شجرة النسب — لن يظهر في الصفحة الرئيسية حتى يُربَط بأب."
      : null;

  return NextResponse.json({
    personId,
    firstName: person.firstName,
    gender: person.gender,
    fatherNameText: person.fatherNameText,
    fatherId: person.fatherId,
    canEdit,
    canEditThisPerson,
    inLineageWarning,
    patronymicTree: {
      pathKey: path.join(" > "),
      fullName: formatArabicPatronymic(path),
    },
    spouses,
    childrenAsFather: person.childrenAsFather,
    childrenAsMother: person.childrenAsMother,
    relatedPeople,
  });
}