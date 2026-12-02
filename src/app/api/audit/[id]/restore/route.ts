import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, canManageAll } from "@/lib/auth";

/** استرجاع محدود من سجل التدقيق — يعيد الحقول المحفوظة في details.person إن وُجدت */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح للمشرف الأعلى" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const log = await prisma.auditLog.findUnique({ where: { id } });
  if (!log?.entityId) return NextResponse.json({ error: "لا يوجد سجل" }, { status: 404 });

  const details = log.details as { person?: Record<string, unknown> } | null;
  const snapshot = details?.person;
  if (!snapshot || typeof snapshot !== "object") {
    return NextResponse.json(
      { error: "لا تتوفر لقطة استرجاع لهذا السجل" },
      { status: 400 },
    );
  }

  const allowed: Record<string, unknown> = {};
  for (const key of [
    "firstName",
    "phone",
    "isDeceased",
    "graveNumber",
    "notes",
    "showPhonePublic",
    "showPhotoPublic",
    "maritalStatus",
    "fatherNameText",
  ]) {
    if (key in snapshot) allowed[key] = snapshot[key];
  }

  const updated = await prisma.person.update({
    where: { id: log.entityId },
    data: allowed,
  });

  await prisma.auditLog.create({
    data: {
      userId: session.id,
      action: "RESTORE_FROM_AUDIT",
      entity: "Person",
      entityId: updated.id,
        details: { fromAuditId: id, restored: allowed } as object,
    },
  });

  return NextResponse.json({ ok: true, person: updated });
}