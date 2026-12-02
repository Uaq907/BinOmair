import { NextResponse } from "next/server";
import { z } from "zod";
import { createPerson, type PersonInput } from "@/lib/person-service";
import { findSimilarPersons } from "@/lib/person-similar";
import { getSession, canEditFamily, canModerate } from "@/lib/auth";
import { canCreateUnderParent } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { revalidateTreePages } from "@/lib/revalidate-tree";

const createSchema = z.object({
  firstName: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE"]),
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
  submitForReview: z.boolean().optional(),
  confirmNewPerson: z.boolean().optional(),
});

export async function GET() {
  const list = await prisma.person.findMany({
    orderBy: { firstName: "asc" },
    select: {
      id: true,
      firstName: true,
      gender: true,
      isDeceased: true,
      fatherId: true,
      motherId: true,
    },
  });
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const body = createSchema.parse(await req.json());

  const allowed = await canCreateUnderParent(
    session,
    body.fatherId,
    body.motherId,
  );
  if (!allowed && canModerate(session.role) === false) {
    if (!body.submitForReview) {
      return NextResponse.json(
        { error: "غير مسموح إضافة هذا الفرد خارج نطاق أسرتك" },
        { status: 403 },
      );
    }
  }

  if (body.submitForReview && !canModerate(session.role)) {
    await prisma.changeRequest.create({
      data: {
        type: "CREATE",
        status: "PENDING",
        payload: body,
        submittedBy: session.email,
      },
    });
    return NextResponse.json({ pending: true });
  }

  if (!body.confirmNewPerson) {
    const similar = await findSimilarPersons(body.firstName, {
      fatherId: body.fatherId ?? null,
    });
    if (similar.length) {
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
  }

  try {
    const person = await createPerson(body as PersonInput);
    await prisma.auditLog.create({
      data: {
        userId: session.id,
        action: "CREATE",
        entity: "Person",
        entityId: person.id,
        details: body,
      },
    });
    revalidateTreePages();
    return NextResponse.json(person, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "فشل الإنشاء";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}