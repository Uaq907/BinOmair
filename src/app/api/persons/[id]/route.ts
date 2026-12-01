import { NextResponse } from "next/server";
import { getPersonDetail, updatePerson, type PersonInput } from "@/lib/person-service";
import { getSession, canEditFamily, canManageAll } from "@/lib/auth";
import { canEditPerson } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  firstName: z.string().min(1).optional(),
  gender: z.enum(["MALE", "FEMALE"]).optional(),
  fatherId: z.string().nullable().optional(),
  motherId: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  isDeceased: z.boolean().optional(),
  deathDate: z.string().nullable().optional(),
  graveNumber: z.string().nullable().optional(),
  showPhonePublic: z.boolean().optional(),
  showPhotoPublic: z.boolean().optional(),
  wifeIds: z.array(z.string()).optional(),
  fatherNameText: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const session = await getSession();
  const publicOnly = !session;
  const detail = await getPersonDetail(id, { publicOnly });
  if (!detail) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  return NextResponse.json({
    ...detail,
    deathDate: detail.deathDate?.toISOString() ?? null,
  });
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = updateSchema.parse(await req.json());

  if (!(await canEditPerson(session, id))) {
    return NextResponse.json({ error: "غير مسموح تعديل هذا الفرد" }, { status: 403 });
  }

  const person = await updatePerson(id, body as PersonInput);

  await prisma.auditLog.create({
    data: {
      userId: session.id,
      action: "UPDATE",
      entity: "Person",
      entityId: id,
      details: body,
    },
  });

  return NextResponse.json(person);
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const { id } = await ctx.params;
  await prisma.person.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}