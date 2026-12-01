import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, canManageAll, hashPassword } from "@/lib/auth";

const patchSchema = z.object({
  role: z.enum(["FAMILY_MEMBER", "MODERATOR", "SUPER_ADMIN"]).optional(),
  personId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = patchSchema.parse(await req.json());

  const data: {
    role?: "FAMILY_MEMBER" | "MODERATOR" | "SUPER_ADMIN";
    personId?: string | null;
    isActive?: boolean;
    passwordHash?: string;
  } = {};

  if (body.role) data.role = body.role;
  if (body.personId !== undefined) data.personId = body.personId;
  if (body.isActive !== undefined) data.isActive = body.isActive;
  if (body.password) data.passwordHash = await hashPassword(body.password);

  const user = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, email: true, role: true, personId: true, isActive: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      details: { ...body, password: body.password ? "[redacted]" : undefined },
    },
  });

  return NextResponse.json(user);
}