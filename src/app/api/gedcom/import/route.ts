import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canEditFamily } from "@/lib/auth";
import { planGedcomImport } from "@/lib/gedcom-import";
import type { DbPersonRow } from "@/lib/person-paths";

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "لم يُرفَع ملف GEDCOM" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "الملف كبير جداً" }, { status: 400 });
  }

  const text = await file.text();
  const rows = await prisma.person.findMany({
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

  const { toCreate, result } = planGedcomImport(text, rows as DbPersonRow[]);
  let created = 0;

  for (const item of toCreate) {
    await prisma.person.create({
      data: {
        firstName: item.firstName.trim(),
        gender: item.gender,
        fatherId: item.fatherId,
      },
    });
    created++;
  }

  await prisma.auditLog.create({
    data: {
      userId: session.id,
      action: "GEDCOM_IMPORT",
      entity: "Person",
      entityId: null,
      details: { ...result, created },
    },
  });

  return NextResponse.json({ ...result, created, ok: true });
}