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

  const allRows = await prisma.person.findMany({
    where: gender === "MALE" || gender === "FEMALE" ? { gender } : undefined,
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

  const byId = new Map(allRows.map((p) => [p.id, p as DbPersonRow]));
  const qLower = q.toLowerCase().replace(/\s+/g, " ");

  const mapped = allRows.map((p) => {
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
      fatherNameText: p.fatherNameText ?? "",
    };
  });

  const normalized = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
  const filtered = mapped.filter((m) => {
    const hay = [
      m.firstName,
      m.label,
      m.pathKey,
      m.fatherNameText,
      m.label.replace(/\s+/g, " "),
    ]
      .filter(Boolean)
      .map((s) => normalized(s));
    return hay.some((h) => h.includes(qLower));
  });

  filtered.sort((a, b) => {
    const aStarts = normalized(a.firstName).startsWith(qLower) || normalized(a.label).startsWith(qLower);
    const bStarts = normalized(b.firstName).startsWith(qLower) || normalized(b.label).startsWith(qLower);
    if (aStarts !== bStarts) return aStarts ? -1 : 1;
    return a.label.localeCompare(b.label, "ar");
  });

  return NextResponse.json(filtered.slice(0, 28));
}