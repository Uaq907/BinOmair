import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canManageAll } from "@/lib/auth";
import { buildFullBackupXlsx } from "@/lib/xlsx-backup";

export async function POST() {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const exportedAt = new Date();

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
    data: { lastBackupAt: exportedAt },
  });

  const xlsx = buildFullBackupXlsx({
    exportedAt: exportedAt.toISOString(),
    people,
    marriages,
    users,
    settings: settings
      ? {
          siteTitle: settings.siteTitle,
          showMalePhotosPublic: settings.showMalePhotosPublic,
          showPhonesPublic: settings.showPhonesPublic,
          treeLayoutStyle: settings.treeLayoutStyle,
          publicTreeLayout: settings.publicTreeLayout,
          lastBackupAt: exportedAt,
        }
      : null,
  });

  const stamp = exportedAt.toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(xlsx), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="binomair-backup-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}