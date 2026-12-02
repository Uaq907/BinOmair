import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canEditFamily } from "@/lib/auth";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { exportGedcom7 } from "@/lib/gedcom7";

export async function GET(req: Request) {
  const session = await getSession();
  const { searchParams } = new URL(req.url);
  const publicMode = searchParams.get("public") === "1";
  if (!publicMode && (!session || !canEditFamily(session.role))) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const people = await prisma.person.findMany({
    select: {
      id: true,
      firstName: true,
      gender: true,
      fatherId: true,
      motherId: true,
      isDeceased: true,
      deathDate: true,
      isTreeRoot: true,
      treeDisplayName: true,
      phone: true,
      photoUrl: true,
      notes: true,
      fatherNameText: true,
    },
  });
  const byId = new Map(people.map((p) => [p.id, p as DbPersonRow]));

  const gedcom = exportGedcom7(
    people.map((p) => ({
      id: p.id,
      firstName: p.firstName,
      gender: p.gender,
      fatherId: p.fatherId,
      motherId: p.motherId,
      isDeceased: p.isDeceased,
      deathDate: p.deathDate?.toISOString() ?? null,
    })),
    byId,
  );

  return new NextResponse(gedcom, {
    headers: {
      "Content-Type": "text/vnd.gedcom; charset=utf-8",
      "Content-Disposition": 'attachment; filename="binomair-family.ged"',
    },
  });
}