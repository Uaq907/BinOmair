import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canEditFamily } from "@/lib/auth";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { formatArabicPatronymic } from "@/lib/person-lineage";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const gender = searchParams.get("gender");
  if (q.length < 1) return NextResponse.json([]);

  const rows = await prisma.person.findMany({
    where: {
      ...(gender === "MALE" || gender === "FEMALE" ? { gender } : {}),
      OR: [
        { firstName: { contains: q, mode: "insensitive" } },
        { treeDisplayName: { contains: q, mode: "insensitive" } },
        { fatherNameText: { contains: q, mode: "insensitive" } },
      ],
    },
    take: 40,
    orderBy: { firstName: "asc" },
    select: {
      id: true,
      firstName: true,
      gender: true,
      fatherId: true,
      motherId: true,
      isTreeRoot: true,
      treeDisplayName: true,
      fatherNameText: true,
    },
  });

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

  const qLower = q.toLowerCase();
  const mapped = rows.map((p) => {
    const row = p as DbPersonRow;
    const { path, pathKey } = buildPathForPerson(row, byId);
    const fullName = formatArabicPatronymic(path);
    return {
      id: p.id,
      firstName: p.firstName,
      gender: p.gender,
      label: fullName,
      pathKey,
      fatherId: p.fatherId,
      motherId: p.motherId,
    };
  });

  const filtered = mapped.filter(
    (m) =>
      m.firstName.toLowerCase().includes(qLower) ||
      m.label.toLowerCase().includes(qLower) ||
      m.pathKey.toLowerCase().includes(qLower),
  );

  return NextResponse.json(filtered.slice(0, 24));
}