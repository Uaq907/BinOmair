import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, canEditFamily } from "@/lib/auth";
import { canCreateUnderParent, canEditPerson } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { createPerson, assertNoDuplicate } from "@/lib/person-service";

const linkChildSchema = z.object({
  action: z.literal("link_child"),
  personId: z.string(),
  fatherId: z.string(),
  motherId: z.string().nullable().optional(),
});

const linkSpouseSchema = z.object({
  action: z.literal("link_spouse"),
  husbandId: z.string(),
  wifeId: z.string(),
});

const createSpouseExternalSchema = z.object({
  action: z.literal("create_spouse_external"),
  spouseOfId: z.string(),
  firstName: z.string().min(1),
  fatherNameText: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE"]),
  siblings: z
    .array(
      z.object({
        firstName: z.string().min(1),
        gender: z.enum(["MALE", "FEMALE"]),
      }),
    )
    .optional(),
});

const createChildSchema = z.object({
  action: z.literal("create_child"),
  firstName: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE"]),
  fatherId: z.string(),
  motherId: z.string().nullable().optional(),
});

const bodySchema = z.discriminatedUnion("action", [
  linkChildSchema,
  linkSpouseSchema,
  createSpouseExternalSchema,
  createChildSchema,
]);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const body = bodySchema.parse(await req.json());

  if (body.action === "link_child") {
    if (!(await canEditPerson(session, body.personId))) {
      return NextResponse.json({ error: "غير مسموح" }, { status: 403 });
    }
    const existing = await prisma.person.findUnique({ where: { id: body.personId } });
    if (!existing) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
    if (existing.fatherId && existing.fatherId !== body.fatherId) {
      return NextResponse.json({ error: "الفرد مربوط بأب آخر مسبقاً" }, { status: 400 });
    }
    try {
      await assertNoDuplicate(existing.firstName, body.fatherId, body.motherId ?? existing.motherId, body.personId);
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "تكرار" }, { status: 400 });
    }
    const updated = await prisma.person.update({
      where: { id: body.personId },
      data: {
        fatherId: body.fatherId,
        motherId: body.motherId ?? existing.motherId,
      },
    });
    await prisma.auditLog.create({
      data: { userId: session.id, action: "LINK_CHILD", entity: "Person", entityId: updated.id, details: body },
    });
    return NextResponse.json(updated);
  }

  if (body.action === "link_spouse") {
  const [husband, wife] = await Promise.all([
    prisma.person.findUnique({ where: { id: body.husbandId } }),
    prisma.person.findUnique({ where: { id: body.wifeId } }),
  ]);
  if (!husband || !wife || husband.gender !== "MALE" || wife.gender !== "FEMALE") {
    return NextResponse.json({ error: "ربط الزواج يتطلب زوجاً وزوجة" }, { status: 400 });
  }
  await prisma.marriage.upsert({
    where: { husbandId_wifeId: { husbandId: body.husbandId, wifeId: body.wifeId } },
    create: { husbandId: body.husbandId, wifeId: body.wifeId },
    update: {},
  });
  await prisma.auditLog.create({
    data: { userId: session.id, action: "LINK_SPOUSE", entity: "Marriage", details: body },
  });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create_spouse_external") {
    const subject = await prisma.person.findUnique({ where: { id: body.spouseOfId } });
    if (!subject) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

    const spouse = await createPerson({
      firstName: body.firstName.trim(),
      gender: body.gender,
      fatherId: null,
      motherId: null,
      fatherNameText: body.fatherNameText.trim(),
    });

    if (subject.gender === "MALE" && body.gender === "FEMALE") {
      await prisma.marriage.create({
        data: { husbandId: subject.id, wifeId: spouse.id },
      });
    } else if (subject.gender === "FEMALE" && body.gender === "MALE") {
      await prisma.marriage.create({
        data: { husbandId: spouse.id, wifeId: subject.id },
      });
    } else {
      return NextResponse.json({ error: "نوع الزوج غير متوافق" }, { status: 400 });
    }

    if (body.siblings?.length) {
      for (const sib of body.siblings) {
        await createPerson({
          firstName: sib.firstName.trim(),
          gender: sib.gender,
          fatherId: null,
          motherId: null,
          fatherNameText: body.fatherNameText.trim(),
          notes: `شقيق/ة لـ ${body.firstName}`,
        });
      }
    }

    await prisma.auditLog.create({
      data: { userId: session.id, action: "CREATE_EXTERNAL_SPOUSE", entity: "Person", entityId: spouse.id, details: body },
    });
    return NextResponse.json(spouse, { status: 201 });
  }

  if (body.action === "create_child") {
    const allowed = await canCreateUnderParent(session, body.fatherId, body.motherId ?? null);
    if (!allowed) return NextResponse.json({ error: "غير مسموح" }, { status: 403 });
    const dup = await prisma.person.findFirst({
      where: {
        firstName: body.firstName.trim(),
        fatherId: body.fatherId,
        motherId: body.motherId ?? null,
      },
    });
    if (dup) return NextResponse.json({ error: "الاسم موجود — اختر «ربط موجود»", existingId: dup.id }, { status: 409 });
    const child = await createPerson(body);
    await prisma.auditLog.create({
      data: { userId: session.id, action: "CREATE_CHILD", entity: "Person", entityId: child.id, details: body },
    });
    return NextResponse.json(child, { status: 201 });
  }

  return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
}