import { NextResponse } from "next/server";
import { getPersonDetail, updatePerson, type PersonInput } from "@/lib/person-service";
import { getSession, canEditFamily, canManageAll } from "@/lib/auth";
import { canEditPerson } from "@/lib/permissions";
import { revalidateTreePages } from "@/lib/revalidate-tree";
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
  showMotherPublic: z.boolean().optional(),
  showSpousePublic: z.boolean().optional(),
  showChildrenPublic: z.boolean().optional(),
  showMaritalStatusPublic: z.boolean().optional(),
  showDeceasedStatusPublic: z.boolean().optional(),
  showDeathDatePublic: z.boolean().optional(),
  showGraveNumberPublic: z.boolean().optional(),
  showEmiratePublic: z.boolean().optional(),
  showFullNamePublic: z.boolean().optional(),
  showFatherNamePublic: z.boolean().optional(),
  emirate: z.string().nullable().optional(),
  wifeIds: z.array(z.string()).optional(),
  fatherNameText: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  maritalStatus: z
    .enum(["UNKNOWN", "SINGLE", "MARRIED", "WIDOWED", "DIVORCED"])
    .optional(),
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

  const before = await prisma.person.findUnique({ where: { id } });
  const person = await updatePerson(id, body as PersonInput);

  await prisma.auditLog.create({
    data: {
      userId: session.id,
      action: "UPDATE",
      entity: "Person",
      entityId: id,
      details: {
        changes: body,
        person: before
          ? {
              firstName: before.firstName,
              phone: before.phone,
              isDeceased: before.isDeceased,
              deathDate: before.deathDate?.toISOString() ?? null,
              graveNumber: before.graveNumber,
              notes: before.notes,
              fatherNameText: before.fatherNameText,
              showPhonePublic: before.showPhonePublic,
              showPhotoPublic: before.showPhotoPublic,
              maritalStatus: before.maritalStatus,
            }
          : null,
      },
    },
  });

  revalidateTreePages();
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