import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canManageAll } from "@/lib/auth";

export async function POST() {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const [people, users, marriages, settings] = await Promise.all([
    prisma.person.findMany(),
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        role: true,
        personId: true,
        isActive: true,
        createdAt: true,
      },
    }),
    prisma.marriage.findMany(),
    prisma.systemSettings.findUnique({ where: { id: "default" } }),
  ]);

  await prisma.systemSettings.update({
    where: { id: "default" },
    data: { lastBackupAt: new Date() },
  });

  const payload = JSON.stringify(
    { exportedAt: new Date().toISOString(), people, users, marriages, settings },
    null,
    2,
  );

  return new NextResponse(payload, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="binomair-backup.json"',
    },
  });
}