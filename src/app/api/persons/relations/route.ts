import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, canEditFamily } from "@/lib/auth";
import { canCreateUnderParent, canEditPerson } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { createPerson } from "@/lib/person-service";
import { findSimilarPersons } from "@/lib/person-similar";
import { revalidateTreePages } from "@/lib/revalidate-tree";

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
  phone: z.string().nullable().optional(),
  emirate: z.string().nullable().optional(),
  showPhonePublic: z.boolean().optional(),
  showEmiratePublic: z.boolean().optional(),
  siblings: z
    .array(
      z.object({
        firstName: z.string().min(1),
        gender: z.enum(["MALE", "FEMALE"]),
        phone: z.string().nullable().optional(),
        emirate: z.string().nullable().optional(),
        showPhonePublic: z.boolean().optional(),
        showEmiratePublic: z.boolean().optional(),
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
  phone: z.string().nullable().optional(),
  emirate: z.string().nullable().optional(),
  confirmNewPerson: z.boolean().optional(),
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
    revalidateTreePages();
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
    revalidateTreePages();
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
      phone: body.phone ?? null,
      emirate: body.emirate ?? null,
      showPhonePublic: body.showPhonePublic ?? false,
      showEmiratePublic: body.showEmiratePublic ?? false,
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
          phone: sib.phone ?? null,
          emirate: sib.emirate ?? null,
          showPhonePublic: sib.showPhonePublic ?? false,
          showEmiratePublic: sib.showEmiratePublic ?? false,
          notes: `شقيق/ة لـ ${body.firstName}`,
        });
      }
    }

    await prisma.auditLog.create({
      data: { userId: session.id, action: "CREATE_EXTERNAL_SPOUSE", entity: "Person", entityId: spouse.id, details: body },
    });
    revalidateTreePages();
    return NextResponse.json(spouse, { status: 201 });
  }

  if (body.action === "create_child") {
    const allowed = await canCreateUnderParent(session, body.fatherId, body.motherId ?? null);
    if (!allowed) return NextResponse.json({ error: "غير مسموح" }, { status: 403 });
    const similar = await findSimilarPersons(body.firstName, { fatherId: body.fatherId });
    if (similar.length && !body.confirmNewPerson) {
      return NextResponse.json(
        {
          code: "SIMILAR_EXISTS",
          candidates: similar,
          message:
            "يوجد سجل بنفس تسلسل النسب بالكامل — اختر الموجود أو أكّد إضافة شخص مستقل",
        },
        { status: 409 },
      );
    }
    const child = await createPerson(body);
    await prisma.auditLog.create({
      data: {
        userId: session.id,
        action: "CREATE_CHILD",
        entity: "Person",
        entityId: child.id,
        details: { body, person: child },
      },
    });
    revalidateTreePages();
    return NextResponse.json(
      {
        ...child,
        treePatch: {
          type: "create_child",
          parentId: body.fatherId,
          person: {
            id: child.id,
            firstName: child.firstName,
            gender: child.gender,
            isDeceased: child.isDeceased,
            isTreeRoot: child.isTreeRoot,
            treeDisplayName: child.treeDisplayName,
            photoUrl: child.photoUrl,
            showPhotoPublic: child.showPhotoPublic,
            fatherId: child.fatherId,
            motherId: child.motherId,
            siblingOrder: child.siblingOrder,
            childCount: 0,
          },
        },
      },
      { status: 201 },
    );
  }

  return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
}