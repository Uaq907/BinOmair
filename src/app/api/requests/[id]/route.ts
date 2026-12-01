import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, canModerate } from "@/lib/auth";
import { createPerson, type PersonInput } from "@/lib/person-service";

const schema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || !canModerate(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const { status } = schema.parse(await req.json());
  const request = await prisma.changeRequest.findUnique({ where: { id } });
  if (!request) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  if (status === "APPROVED" && request.type === "CREATE") {
    await createPerson(request.payload as PersonInput);
  }

  await prisma.changeRequest.update({
    where: { id },
    data: { status, reviewedBy: session.id },
  });

  return NextResponse.json({ ok: true });
}