import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canEditFamily } from "@/lib/auth";
import { personDisplayLabel } from "@/lib/person-label";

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
    take: 24,
    orderBy: { firstName: "asc" },
    include: { father: { select: { firstName: true } } },
  });

  return NextResponse.json(
    rows.map((p) => ({
      id: p.id,
      firstName: p.firstName,
      gender: p.gender,
      label: personDisplayLabel(p),
      fatherId: p.fatherId,
      motherId: p.motherId,
    })),
  );
}